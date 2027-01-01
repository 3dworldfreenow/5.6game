"""python scripts/draw.py "a red star" "blue fish" --checkpoint checkpoints/images/last.pt"""
import argparse
import sys
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.data import to_indices
from dotmind.flow import sample
from dotmind.model import DotMind
from dotmind.preview import save_gif
from dotmind.tokenizer import UNK, encode, words

p = argparse.ArgumentParser()
p.add_argument("prompts", nargs="+")
p.add_argument("--checkpoint", type=Path, default=ROOT / "checkpoints/images/last.pt")
p.add_argument("--out", type=Path, default=ROOT / "checkpoints/drawing.gif")
p.add_argument("--each", type=int, default=8, help="pictures per prompt, one row each")
p.add_argument("--steps", type=int, default=16)
p.add_argument("--guidance", type=float, default=2.0)
p.add_argument("--seed", type=int, default=0)
a = p.parse_args()

for text in a.prompts:
    unknown = [w for w in words(text) if encode(w)[0] == UNK]
    if unknown:
        print(f"{text!r}: the model has never seen {', '.join(unknown)}")
device = "cuda" if torch.cuda.is_available() else "cpu"
state = torch.load(a.checkpoint, map_location=device, weights_only=True)
model = DotMind(**state["config"]).to(device).eval()
model.load_state_dict(state["ema"])
tokens = torch.tensor([encode(t) for t in a.prompts for _ in range(a.each)], device=device)
pics = sample(model, tokens, steps=a.steps, guidance=a.guidance,
              generator=torch.Generator(device).manual_seed(a.seed))
a.out.parent.mkdir(parents=True, exist_ok=True)
save_gif(to_indices(pics[:, :, None]).cpu(), a.out, columns=a.each)
print("saved", a.out)
