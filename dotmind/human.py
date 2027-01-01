"""Draws full people, 32x32 and 8 frames, as a jointed figure.

Separate from the 16x16 sprites: adding words to the tokenizer changes the model's
size, so people join the vocabulary when the 32x32 model is trained.
"""
import math
import re

import numpy as np

from .sprites import COLORS, PALETTE

SIZE, FRAMES = 32, 8
# 16-19 skin, 20 eyes and mouth, 21 blond, 22 ginger.
HUMAN_PALETTE = np.concatenate([PALETTE, np.array([
    (255, 219, 185), (232, 180, 130), (176, 116, 74), (112, 70, 46),
    (40, 24, 28), (236, 200, 110), (196, 84, 36)], dtype=np.uint8)])
SKINS = [16, 17, 18, 19]
DARK, SHOE = 20, 15
HAIR = {"black": 9, "brown": 11, "blond": 21, "ginger": 22, "grey": 10}
STYLES = ["short", "long"]
TROUSERS = {"blue": 3, "grey": 10, "green": 14, "white": 8}
ACTIONS = {
    "left": ["walking left", "walking to the left"],
    "right": ["walking right", "walking to the right"],
    "wave": ["waving", "waving hello"],
    "jump": ["jumping", "jumping up and down"],
    "dance": ["dancing"],
    "stand": ["standing still", "standing"],
}
TEMPLATES = [
    "a person in a {shirt} shirt with {hair} hair is {action}",
    "a person with {style} {hair} hair and a {shirt} shirt is {action}",
    "{action} is a person in a {shirt} shirt and {trousers} trousers",
    "a {action} person with {hair} hair, a {shirt} shirt and {trousers} trousers",
]


def _box(img, y, x, h, w, color):
    y, x = round(y), round(x)
    img[max(y, 0):max(y + h, 0), max(x, 0):max(x + w, 0)] = color


def _limb(img, points, width, color):
    """A thick line through (y, x) points."""
    for (y0, x0), (y1, x1) in zip(points, points[1:]):
        n = max(round(max(abs(y1 - y0), abs(x1 - x0))), 1)
        for i in range(n + 1):
            _box(img, y0 + (y1 - y0) * i / n, x0 + (x1 - x0) * i / n, width, width, color)


def _arm(img, shoulder, elbow, hand, shirt, skin):
    _limb(img, [shoulder, elbow], 2, shirt)
    _limb(img, [elbow, hand], 2, skin)


def _leg(img, hip, knee, foot, trousers, toe=0):
    _limb(img, [hip, knee, foot], 3, trousers)
    _box(img, foot[0] + 2, foot[1] + min(toe, 0), 2, 3 + abs(toe), SHOE)


def _head(img, top, x, skin, hair, style, side):
    _box(img, top + 1, x, 7, 8, skin)
    _box(img, top, x + 1, 1, 6, hair)
    _box(img, top + 1, x, 2, 8, hair)
    long = 9 if style == "long" else 3
    if side:  # facing right
        _box(img, top + 1, x, long, 3, hair)
        _box(img, top + 4, x + 6, 2, 1, DARK)
        _box(img, top + 5, x + 8, 1, 1, skin)
    else:
        _box(img, top + 1, x, long, 1, hair)
        _box(img, top + 1, x + 7, long, 1, hair)
        _box(img, top + 4, x + 2, 2, 1, DARK)
        _box(img, top + 4, x + 5, 2, 1, DARK)
        _box(img, top + 7, x + 3, 1, 2, DARK)


def _side(img, x, a, shirt, trousers, skin, hair, style):
    """Walking to the right. `a` is the angle of the step cycle."""
    top = 3 - round(abs(math.cos(a)))  # the body rises as the legs pass
    hip = top + 17

    def leg(angle):
        foot = 26 - 2.4 * max(math.cos(angle), 0)  # the foot lifts as it swings forward
        reach = 4.5 * math.sin(angle)
        return (hip, x), (22, x + reach * .5 + (1.5 if math.cos(angle) > .3 else 0)), (foot, x + reach)

    def arm(angle):
        swing = 4 * math.sin(angle)
        return (top + 9, x), (top + 13, x + swing * .5), (top + 16, x + swing + .5)

    _arm(img, *arm(a), shirt, skin)
    _leg(img, *leg(a + math.pi), trousers, 1)
    _leg(img, *leg(a), trousers, 1)
    _box(img, top + 8, x - 1, 9, 5, shirt)
    _head(img, top, x - 3, skin, hair, style, True)
    _limb(img, arm(a + math.pi), 2, skin)  # a bare near arm stands out from the shirt


def _front(img, x, action, t, shirt, trousers, skin, hair, style):
    a = 2 * math.pi * t / FRAMES
    lift = crouch = lean = 0
    left, right = (16, x - 7), (16, x + 5)          # hands, relative to the head top
    elbow_l, elbow_r = (13, x - 6), (13, x + 4)
    if action == "wave":
        elbow_r, right = (8, x + 7), (2, x + 8 + 2.5 * math.sin(2 * a))
    elif action == "jump":
        lift = max(round(3 * math.sin(a)), 0)
        crouch = max(round(-2 * math.sin(a)), 0)
        up = lift * 3
        elbow_l, elbow_r = (13 - up * .5, x - 7), (13 - up * .5, x + 5)
        left, right = (16 - up, x - 9), (16 - up, x + 7)
    elif action == "dance":
        lean = round(2 * math.sin(a))
        crouch = round(abs(math.sin(a)))
        high, low = 4, 14
        mix = .5 + .5 * math.sin(a)
        left, right = (high + (low - high) * mix, x - 10), (low - (low - high) * mix, x + 8)
        elbow_l, elbow_r = (11, x - 8), (11, x + 6)
    top = 3 - lift + crouch
    hip, foot = top + 17, 26 - lift
    for s in (-4, 1):
        bend = -crouch if s < 0 else crouch
        _leg(img, (hip, x + s), ((hip + foot) / 2, x + s + bend), (foot, x + s), trousers)
    bx = x + lean
    for shoulder, elbow, hand in (((9, bx - 5), elbow_l, left), ((9, bx + 3), elbow_r, right)):
        _arm(img, *[(top + py, px) for py, px in (shoulder, elbow, hand)], shirt, skin)
    _box(img, top + 8, bx - 4, 9, 8, shirt)
    _box(img, top + 8, bx - 1, 1, 2, skin)
    _head(img, top, bx - 4, skin, hair, style, False)


def draw_human(shirt, trousers, hair, style, action, rng):
    """One clip of HUMAN_PALETTE indices, shaped (FRAMES, 32, 32)."""
    clip = np.zeros((FRAMES, SIZE, SIZE), dtype=np.uint8)
    skin = int(rng.choice(SKINS))
    look = (COLORS.index(shirt) + 1, TROUSERS[trousers], skin, HAIR[hair], style)
    phase = int(rng.integers(FRAMES))
    if action in ("left", "right"):
        x = int(rng.integers(6, 14))
        for t in range(FRAMES):
            _side(clip[t], x + t, 2 * math.pi * (t + phase) / FRAMES, *look)
        return clip[:, :, ::-1].copy() if action == "left" else clip
    x = int(rng.integers(11, 22))
    for t in range(FRAMES):
        _front(clip[t], x, action, t + phase, *look)
    return clip


def human_caption(shirt, trousers, hair, style, action, rng):
    text = str(rng.choice(TEMPLATES)).format(
        shirt=shirt, trousers=trousers, hair=hair, style=style, action=rng.choice(ACTIONS[action]))
    return re.sub(r"\ba (?=[aeiou])", "an ", text)


def random_human(rng, action=None):
    """Returns a clip and a caption for it."""
    look = [str(rng.choice(list(o))) for o in (COLORS, TROUSERS, HAIR, STYLES)]
    action = action or str(rng.choice(list(ACTIONS)))
    return draw_human(*look, action, rng), human_caption(*look, action, rng)
