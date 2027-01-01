"""python scripts/make_mobile.py  ->  mobile/index.html, with the poses from dotmind/human.py"""
import json
import math
import sys
from itertools import groupby
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.human import DARK, FRAMES, HAIR, HUMAN_PALETTE, SHOE, SKINS, SIZE, STYLES, _front, _side
from dotmind.sprites import COLORS

# Every part gets its own index, so that the page can recolour it.
SHIRT, TROUSERS, SKIN, HAIR_INDEX = 1, 3, 16, 11
LETTERS = {0: ".", SHIRT: "s", TROUSERS: "t", SKIN: "k", HAIR_INDEX: "h", DARK: "d", SHOE: "o"}


def poses():
    out = {}
    for action in ("right", "wave", "jump", "dance", "stand"):
        for style in STYLES:
            clip = np.zeros((FRAMES, SIZE, SIZE), dtype=np.uint8)
            look = (SHIRT, TROUSERS, SKIN, HAIR_INDEX, style)
            for t in range(FRAMES):
                if action == "right":
                    _side(clip[t], 15, 2 * math.pi * t / FRAMES, *look)
                else:
                    _front(clip[t], 16, action, t, *look)
            out[f"{action}-{style}"] = "".join(
                f"{len(list(run))}{LETTERS[i]}" for i, run in groupby(clip.ravel().tolist()))
    return out


def color(i):
    return "#%02x%02x%02x" % tuple(HUMAN_PALETTE[i])


page = (ROOT / "mobile/template.html").read_text()
shades = {name: color(i + 1) for i, name in enumerate(COLORS)}
shades.update(grey=color(10), brown=color(11), black=color(9))
for key, value in dict(POSES=poses(), COLORS=shades, SKINS=[color(i) for i in SKINS],
                       HAIR={k: color(i) for k, i in HAIR.items()}).items():
    assert f"/*{key}*/" in page
    page = page.replace(f"/*{key}*/", json.dumps(value))
(ROOT / "mobile/index.html").write_text(page)
print(f"mobile/index.html {len(page) / 1000:.0f} KB")
