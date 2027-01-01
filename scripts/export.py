"""python scripts/export.py  ->  a small fp16 file with only what drawing needs"""
import argparse
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser()
p.add_argument("--checkpoint", type=Path, default=ROOT / "checkpoints/images/last.pt")
p.add_argument("--out", type=Path, default=ROOT / "checkpoints/dotmind-sprites.pt")
a = p.parse_args()
s = torch.load(a.checkpoint, map_location="cpu", weights_only=True)
torch.save(dict(ema={k: v.half() for k, v in s["ema"].items()}, config=s["config"], step=s["step"]), a.out)
print(f"{a.out} {a.out.stat().st_size / 1e6:.1f} MB")
