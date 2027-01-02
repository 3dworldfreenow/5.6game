"""Trains text -> single picture, or with --movies text -> 8-frame movie.

python scripts/train_images.py --overfit 32 --steps 400   # bug check, no GPU needed
python scripts/train_images.py                            # full run, use a GPU
python scripts/train_images.py --movies --batch 64 --start weights/dotmind-sprites.pt
Running the same command again continues from the last checkpoint.
"""
import argparse
import copy
import sys
import time
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.data import ClipDataset, to_indices, to_rgb
from dotmind.flow import flow_loss, sample
from dotmind.model import DotMind, DotMindMovie, size_mb
from dotmind.preview import save_gif
from dotmind.score import score, score_movies

p = argparse.ArgumentParser()
p.add_argument("--data", type=Path, default=ROOT / "data")
p.add_argument("--out", type=Path, default=None)
p.add_argument("--steps", type=int, default=20000)
p.add_argument("--batch", type=int, default=256)
p.add_argument("--lr", type=float, default=1e-3)
p.add_argument("--eval-every", type=int, default=1000)
p.add_argument("--eval-size", type=int, default=256, help="how many to score per split")
p.add_argument("--overfit", type=int, default=0, help="memorise this many pictures")
p.add_argument("--movies", action="store_true")
p.add_argument("--start", type=Path, help="begin with the skills of this saved model")
p.add_argument("--seed", type=int, default=0)
a = p.parse_args()
a.out = a.out or ROOT / "checkpoints" / (("overfit-" if a.overfit else "") + ("movies" if a.movies else "images"))

torch.manual_seed(a.seed)
device = "cuda" if torch.cuda.is_available() else "cpu"


def load(split):
    d = ClipDataset(a.data / f"{split}.npz", train=False)
    return d.clips.to(device), d.tokens.to(device), d.labels


def pick_frames(clips):
    """Whole movies, or one random frame per clip that is not blank."""
    if a.movies:
        return clips
    f = torch.multinomial(clips.flatten(2).any(2).float(), 1)[:, 0]
    return clips[torch.arange(len(clips), device=clips.device), f, None]


clips, tokens, labels = load("train")
if a.overfit:
    # Spread over the combinations, with one fixed frame and caption each.
    keep = torch.arange(a.overfit) * 336 // a.overfit
    fixed = pick_frames(clips[keep])
    tokens, labels = tokens[keep, :1], labels[keep]
    a.batch = min(a.batch, 2 * a.overfit)
    evals = {"memorised": (tokens[:, 0], labels)}
else:
    evals = {s: (t[:a.eval_size, 0], l[:a.eval_size]) for s in ("val", "heldout") for _, t, l in [load(s)]}

model = DotMindMovie() if a.movies else DotMind()
if a.start:
    known = torch.load(a.start, map_location="cpu", weights_only=True)["ema"]
    new, extra = model.load_state_dict(known, strict=False)
    assert not extra and all(k.startswith(("motion.", "board.")) for k in new), (new, extra)
    print("starting from", a.start)
model = model.to(device)
if not a.movies:
    model = model.to(memory_format=torch.channels_last)
ema = copy.deepcopy(model).requires_grad_(False)
opt = torch.optim.AdamW([x for k, x in model.named_parameters() if not k.startswith("board.")], a.lr, weight_decay=0.01)
start = 0
a.out.mkdir(parents=True, exist_ok=True)
ckpt = a.out / "last.pt"
new_board = a.movies
if ckpt.exists() and not a.overfit:
    s = torch.load(ckpt, map_location=device, weights_only=True)
    for net, saved in (model, s["model"]), (ema, s["ema"]):
        new, extra = net.load_state_dict(saved, strict=False)
        assert not extra and all(k.startswith("board.") for k in new), (new, extra)
    new_board = any(k.startswith("board.") for k in new)
    opt.load_state_dict(s["opt"])
    start = s["step"]
    print("continuing from step", start)
print(f"{device}, {sum(x.numel() for x in model.parameters()):,} numbers, {size_mb(model):.1f} MB in fp16")


def train_board(steps=3000, batch=256):
    """Teaches the storyboard the average movie for each caption. No noise, so it is quick."""
    board = model.board
    learn = torch.optim.AdamW(board.parameters(), 2e-3, weight_decay=0.01)
    for step in range(1, steps + 1):
        i = torch.randint(len(tokens), (batch,), device=device)
        k = torch.randint(tokens.shape[1], (batch,), device=device)
        for group in learn.param_groups:
            group["lr"] = 2e-3 * min(step / 100, 1) * (1 - step / (steps + 1))
        loss = torch.nn.functional.mse_loss(board(tokens[i, k]), to_rgb(fixed[i] if a.overfit else clips[i]))
        learn.zero_grad()
        loss.backward()
        learn.step()
        if step % 500 == 0:
            print(f"storyboard step {step} loss {loss.item():.4f}", flush=True)
    ema.board.load_state_dict(board.state_dict())


if new_board:
    train_board()
if a.movies:
    model.board.requires_grad_(False)


def evaluate(step):
    for name, (tok, lab) in evals.items():
        g = torch.Generator(device).manual_seed(0)
        shape = (3, 8, 16, 16) if a.movies else (3, 16, 16)
        pics = sample(ema, tok, shape, generator=g)
        pics = to_indices(pics if a.movies else pics[:, :, None]).cpu()
        msg = " ".join(f"{k} {v:.0%}" for k, v in (score_movies(pics, lab) if a.movies else score(pics[:, 0], lab)).items())
        if a.overfit:
            msg += f"  pixels {(pics == fixed.cpu()).float().mean():.1%}"
            msg += f"  perfect {(pics == fixed.cpu()).flatten(1).all(1).float().mean():.0%}"
        print(f"  step {step} {name:9} {msg}", flush=True)
        save_gif(pics[:48], a.out / f"{name}.gif")


def save(step):
    tmp = ckpt.with_suffix(".tmp")  # a disconnect mid-save cannot ruin the old file
    torch.save(dict(model=model.state_dict(), ema=ema.state_dict(), opt=opt.state_dict(),
                    step=step, config=model.config), tmp)
    tmp.replace(ckpt)


if new_board and start:  # an older movie model just gained a storyboard
    evaluate(start)
    save(start)


began, total = time.time(), 0.0
for step in range(start + 1, a.steps + 1):
    i = torch.randint(len(tokens), (a.batch,), device=device)
    frames = fixed[i] if a.overfit else pick_frames(clips[i])
    k = torch.randint(tokens.shape[1], (a.batch,), device=device)
    for group in opt.param_groups:  # warm up, then fall to zero
        group["lr"] = a.lr * min(step / 100, 1) * (1 - step / (a.steps + 1))
    with torch.autocast("cpu", torch.bfloat16, enabled=device == "cpu"):  # faster on recent CPUs
        video = to_rgb(frames)
        loss = flow_loss(model, video if a.movies else video[:, :, 0], tokens[i, k])
    opt.zero_grad()
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    decay = min(0.999, step / (step + 10))
    with torch.no_grad():
        torch._foreach_lerp_(list(ema.parameters()), list(model.parameters()), 1 - decay)
    total += loss.item()
    if step % 100 == 0:
        print(f"step {step} loss {total / 100:.4f} {(time.time() - began) / (step - start):.3f}s/step", flush=True)
        total = 0.0
    if step % a.eval_every == 0 or step == a.steps:
        evaluate(step)
        save(step)
