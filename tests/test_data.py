import sys
from itertools import product
from pathlib import Path

import numpy as np
import pytest
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotmind.data import make_loader, to_indices, to_rgb
from dotmind.generate import MOTIONS, SPEEDS, draw, is_held_out, make_splits
from dotmind.sprites import COLORS, MASKS, PALETTE, SHAPES
from dotmind.tokenizer import MAX_LEN, UNK, VOCAB, decode, encode, words


@pytest.fixture(scope="module")
def splits():
    return make_splits(dict(train=3000, val=400, heldout=400), seed=1)


def test_sprites_are_7x7():
    assert all(m.shape == (7, 7) for m in MASKS.values())


def test_no_clip_repeats_across_splits(splits):
    keys = [c.tobytes() for d in splits.values() for c in d["clips"]]
    assert len(keys) == len(set(keys))


def test_heldout_combinations_never_in_training(splits):
    combos = {k: {tuple(r[:3]) for r in d["labels"].tolist()} for k, d in splits.items()}
    assert len(combos["heldout"]) == 48 and len(combos["train"]) == 336
    assert not combos["heldout"] & (combos["train"] | combos["val"])


def test_every_pair_is_seen_in_training():
    kept = [k for k in product(COLORS, SHAPES, MOTIONS) if not is_held_out(*k)]
    assert len({(c, s) for c, s, _ in kept}) == 64
    assert len({(c, m) for c, _, m in kept}) == len({(s, m) for _, s, m in kept}) == 48


def test_pixels_match_labels(splits):
    for d in splits.values():
        for clip, lab in zip(d["clips"], d["labels"]):
            assert set(np.unique(clip)) == {0, lab[0] + 1}


@pytest.mark.parametrize("speed", SPEEDS)
@pytest.mark.parametrize("motion", MOTIONS)
def test_motion_matches_name(motion, speed):
    rng = np.random.default_rng(0)
    for _ in range(100):
        clip = draw("red", "box", motion, speed, rng) > 0
        on = clip.any((1, 2))
        if motion == "blink":
            assert on.sum() == 4
            continue
        assert on.all()
        # Bounding-box centres: cropping at an edge cannot shift the other axis.
        ys, xs = (np.array([np.ptp(n) / 2 + n.min() for n in (np.nonzero(f)[i] for f in clip)])
                  for i in (0, 1))
        dy, dx = ys[-1] - ys[0], xs[-1] - xs[0]
        if motion == "bounce":
            assert np.ptp(xs) == 0 and np.diff(ys).min() < 0 < np.diff(ys).max()
        else:
            want = {"left": dx < 0, "right": dx > 0, "up": dy < 0, "down": dy > 0}
            assert want[motion] and (dx == 0 or dy == 0)


def test_captions_are_known_distinct_and_name_the_colour(splits):
    for d in splits.values():
        for row, lab in zip(d["captions"].tolist(), d["labels"]):
            assert len(set(row)) == 3
            for text in row:
                assert COLORS[lab[0]] in text and len(words(text)) <= MAX_LEN
                assert UNK not in encode(text) and decode(encode(text)) == text


def test_unknown_word():
    assert encode("red dragon")[1] == UNK and len(VOCAB) < 200


def test_palette_round_trip_survives_noise():
    idx = torch.randint(len(PALETTE), (2, 8, 16, 16), dtype=torch.uint8)
    rgb = to_rgb(idx)
    assert rgb.shape == (2, 3, 8, 16, 16) and rgb.abs().max() <= 1
    assert torch.equal(to_indices(rgb + 0.02 * torch.randn_like(rgb).clamp(-2, 2)), idx)


def test_loader(splits, tmp_path):
    np.savez(tmp_path / "t.npz", **splits["val"])
    b = next(iter(make_loader(tmp_path / "t.npz", batch_size=32)))
    assert b["video"].shape == (32, 3, 8, 16, 16)
    assert b["tokens"].shape == (32, MAX_LEN) and b["labels"].shape == (32, 4)
