"""python scripts/make_dataset.py  ->  data/{train,val,heldout}.npz + previews"""
import argparse
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.generate import make_splits
from dotmind.preview import save_gif

p = argparse.ArgumentParser()
p.add_argument("--train", type=int, default=20000)
p.add_argument("--val", type=int, default=1000)
p.add_argument("--heldout", type=int, default=1000)
p.add_argument("--seed", type=int, default=0)
p.add_argument("--out", type=Path, default=ROOT / "data")
a = p.parse_args()

a.out.mkdir(parents=True, exist_ok=True)
(ROOT / "previews").mkdir(exist_ok=True)
for name, d in make_splits(dict(train=a.train, val=a.val, heldout=a.heldout), a.seed).items():
    path = a.out / f"{name}.npz"
    np.savez_compressed(path, **d)
    pick = np.random.default_rng(0).choice(len(d["clips"]), min(48, len(d["clips"])), replace=False)
    save_gif(d["clips"][pick], ROOT / "previews" / f"{name}.gif")
    print(f"{name:8} {len(d['clips']):6} clips  {path.stat().st_size / 1e6:.1f} MB  e.g. {d['captions'][0][0]}")
