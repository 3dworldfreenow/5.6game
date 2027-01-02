"""python scripts/draw.py "a red star" "blue fish" --checkpoint checkpoints/images/last.pt"""
import argparse
import sys
from pathlib import Path

import torch
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.data import to_indices
from dotmind.flow import sample
from dotmind.model import build
from dotmind.preview import save_gif
from dotmind.sprites import PALETTE
from dotmind.tokenizer import UNK, encode, words

p = argparse.ArgumentParser()
p.add_argument("prompts", nargs="+")
p.add_argument("--checkpoint", type=Path, default=ROOT / "checkpoints/images/last.pt")
p.add_argument("--out", type=Path, default=ROOT / "checkpoints/drawing.gif")
p.add_argument("--each", type=int, default=8, help="pictures per prompt, one row each")
p.add_argument("--steps", type=int, default=16)
p.add_argument("--guidance", type=float, default=2.0)
p.add_argument("--big", type=int, default=0, help="also save each result this wide, e.g. 480: PNG, or GIF for movies")
p.add_argument("--seed", type=int, default=0)
a = p.parse_args()

for text in a.prompts:
    unknown = [w for w in words(text) if encode(w)[0] == UNK]
    if unknown:
        print(f"{text!r}: the model has never seen {', '.join(unknown)}")
device = "cuda" if torch.cuda.is_available() else "cpu"
state = torch.load(a.checkpoint, map_location=device, weights_only=True)
model = build(state["config"]).to(device).eval()
model.load_state_dict(state["ema"])
tokens = torch.tensor([encode(t) for t in a.prompts for _ in range(a.each)], device=device)
movie = "frames" in state["config"]
shape = (3, state["config"]["frames"], 16, 16) if movie else (3, 16, 16)
pics = sample(model, tokens, shape, steps=a.steps, guidance=a.guidance,
              generator=torch.Generator(device).manual_seed(a.seed))
a.out.parent.mkdir(parents=True, exist_ok=True)
clips = to_indices(pics if movie else pics[:, :, None]).cpu()
save_gif(clips, a.out, columns=a.each)
if a.big:  # whole-number enlargement keeps every pixel a sharp square
    scale = max(a.big // clips.shape[-1], 1)
    for i, clip in enumerate(clips.numpy()):
        big = [Image.fromarray(PALETTE[f].repeat(scale, 0).repeat(scale, 1)) for f in clip]
        name = a.out.with_name(f"{a.out.stem}-{i + 1}.{'gif' if movie else 'png'}")
        big[0].save(name, **dict(save_all=True, append_images=big[1:], duration=150, loop=0) if movie else {})
print("saved", a.out)
