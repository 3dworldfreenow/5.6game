"""Draws labelled clips and writes captions for them."""
import numpy as np

from .sprites import COLORS, MASKS, SHAPES, SPRITE

SIZE, FRAMES = 16, 8
MOTIONS = ["left", "right", "up", "down", "bounce", "blink"]
SPEEDS = ["slow", "fast"]
LO, HI = -2, SIZE - SPRITE + 2  # a sprite may hang 2 pixels off the edge

SHAPE_WORDS = {
    "ball": ["ball", "circle"], "box": ["box", "square"], "star": ["star"],
    "fish": ["fish"], "heart": ["heart"], "tree": ["tree"],
    "ghost": ["ghost", "spirit"], "car": ["car", "automobile"],
}
MOTION_WORDS = {
    "left": ["moving left", "going left", "sliding to the left"],
    "right": ["moving right", "going right", "sliding to the right"],
    "up": ["moving up", "going up", "rising"],
    "down": ["moving down", "going down", "falling"],
    "bounce": ["bouncing", "jumping up and down", "hopping"],
    "blink": ["blinking", "flashing", "flickering"],
}
SPEED_WORDS = {"slow": "slowly", "fast": "quickly"}
TEMPLATES = [
    "a {c} {s} {m}", "{c} {s} {m}", "the {s} is {c} and it is {m}",
    "{m} is a {c} {s}", "show a {s} that is {c} and {m}",
]


def is_held_out(color, shape, motion):
    """1 in 8 combinations never appear in training, though every pair does."""
    return (COLORS.index(color) + SHAPES.index(shape) + MOTIONS.index(motion)) % 8 == 0


def draw(color, shape, motion, speed, rng):
    """Returns one clip of palette indices, shaped (FRAMES, SIZE, SIZE)."""
    t = np.arange(FRAMES)
    x = np.full(FRAMES, rng.integers(LO, HI + 1))
    y = np.full(FRAMES, rng.integers(LO, HI + 1))
    visible = np.ones(FRAMES, dtype=bool)
    if motion in ("left", "right", "up", "down"):
        step = t if speed == "fast" else t // 2
        path = rng.integers(LO, HI - step[-1] + 1) + step
        if motion in ("left", "up"):
            path = path[::-1]
        if motion in ("left", "right"):
            x = path
        else:
            y = path
    elif motion == "bounce":
        period = 4 if speed == "fast" else 8
        height = rng.integers(5, 9)
        phase = rng.integers(period)
        y = rng.integers(8, HI + 1) - np.rint(
            height * np.abs(np.sin(np.pi * (t + phase) / period))).astype(int)
    else:
        hold = 1 if speed == "fast" else 2
        visible = ((t + rng.integers(2 * hold)) // hold) % 2 == 0

    # Draw on a padded canvas so that overhanging sprites are cropped.
    pad = SPRITE
    canvas = np.zeros((FRAMES, SIZE + 2 * pad, SIZE + 2 * pad), dtype=np.uint8)
    mask = MASKS[shape][:, ::-1] if motion == "left" else MASKS[shape]
    for f in np.flatnonzero(visible):
        r, c = y[f] + pad, x[f] + pad
        canvas[f, r:r + SPRITE, c:c + SPRITE] = mask * (COLORS.index(color) + 1)
    return canvas[:, pad:-pad, pad:-pad].copy()


def caption(color, shape, motion, speed, rng, n=3):
    """Returns n different captions. About half of all captions name the speed."""
    found = []
    while len(found) < n:
        m = str(rng.choice(MOTION_WORDS[motion]))
        if rng.random() < 0.5:
            m += " " + SPEED_WORDS[speed]
        text = str(rng.choice(TEMPLATES)).format(
            c=color, s=rng.choice(SHAPE_WORDS[shape]), m=m)
        if text not in found:
            found.append(text)
    return found


def make_splits(sizes, seed=0):
    """Makes train, val and heldout. No clip appears twice in any of them."""
    rng = np.random.default_rng(seed)
    combos = [(c, s, m) for c in COLORS for s in SHAPES for m in MOTIONS]
    seen, out = set(), {}
    for split, size in sizes.items():
        pool = [k for k in combos if is_held_out(*k) == (split == "heldout")]
        clips, labels, captions = [], [], []
        for i in range(size):
            c, s, m = pool[i % len(pool)]  # equal numbers of each combination
            for _ in range(1000):
                speed = str(rng.choice(SPEEDS))
                clip = draw(c, s, m, speed, rng)
                if (key := clip.tobytes()) not in seen:
                    break
            else:
                raise ValueError(f"no unused clips left for {c} {s} {m}")
            seen.add(key)
            clips.append(clip)
            labels.append((COLORS.index(c), SHAPES.index(s),
                           MOTIONS.index(m), SPEEDS.index(speed)))
            captions.append(caption(c, s, m, speed, rng))
        out[split] = dict(clips=np.stack(clips), labels=np.array(labels, dtype=np.uint8),
                          captions=np.array(captions))
    return out
