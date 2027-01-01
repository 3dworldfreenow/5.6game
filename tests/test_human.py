import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotmind.human import ACTIONS, HAIR, HUMAN_PALETTE, SHOE, SKINS, draw_human, random_human
from dotmind.sprites import COLORS


@pytest.mark.parametrize("action", ACTIONS)
def test_person_is_whole_and_moves_as_named(action):
    rng = np.random.default_rng(0)
    for _ in range(60):
        clip = draw_human("red", "blue", "brown", "long", action, rng)
        assert clip.shape == (8, 32, 32) and clip.max() < len(HUMAN_PALETTE)
        for f in clip:  # hair, shirt, trousers, shoes and skin all show in every frame
            assert {HAIR["brown"], 1, 3, SHOE} <= set(f.flat) and set(f.flat) & set(SKINS)
        x = [np.nonzero(f == HAIR["brown"])[1].mean() for f in clip]
        top = [np.nonzero(f)[0].min() for f in clip]
        moves = (clip[1:] != clip[:-1]).any()
        assert moves == (action != "stand")
        if action in ("left", "right"):
            assert (np.diff(x) < 0).all() if action == "left" else (np.diff(x) > 0).all()
        if action == "jump":
            assert np.ptp(top) >= 4


def test_captions():
    rng = np.random.default_rng(0)
    for _ in range(300):
        clip, text = random_human(rng)
        assert "person" in text and " a orange" not in " " + text
        color = next(c for c in COLORS if f"{c} shirt" in text)
        assert (clip == COLORS.index(color) + 1).any()
