import sys
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotmind.flow import flow_loss, sample
from dotmind.generate import make_splits
from dotmind.model import DotMind, build, size_mb
from dotmind.score import read_pictures, score, score_movies
from dotmind.tokenizer import MAX_LEN, PAD, encode


def real_frames():
    d = make_splits(dict(train=1500, val=10, heldout=300), seed=3)
    clips = np.concatenate([d["train"]["clips"], d["heldout"]["clips"]])
    labels = np.concatenate([d["train"]["labels"], d["heldout"]["labels"]])
    on = clips.any((2, 3))
    n, t = np.nonzero(on)
    return clips[n, t], labels[n]


def test_scorer_reads_real_frames_perfectly():
    frames, labels = real_frames()
    assert score(frames, labels) == dict(color=1.0, shape=1.0, both=1.0)


def test_scorer_rejects_blank_noise_and_wrong_labels():
    frames, labels = real_frames()
    assert score(np.zeros((4, 16, 16), np.uint8), labels[:4])["both"] == 0
    noise = np.random.default_rng(0).integers(0, 16, (200, 16, 16))
    assert score(noise, labels[:200])["shape"] == 0
    wrong = labels.copy()
    wrong[:, 1] = (wrong[:, 1] + 1) % 8
    assert score(frames, wrong)["shape"] == 0
    assert read_pictures(np.zeros((1, 16, 16)))[0][0] == -1


def test_model_size_and_empty_caption():
    m = DotMind()
    assert 2.5 < size_mb(m) < 20
    out = m(torch.randn(2, 3, 16, 16), torch.rand(2), torch.full((2, MAX_LEN), PAD))
    assert out.shape == (2, 3, 16, 16) and out.isfinite().all()


def test_text_changes_the_output_and_padding_does_not():
    torch.manual_seed(0)
    m = DotMind().eval()
    for p in m.parameters():  # undo the zero starts so that signals get through
        if not p.any():
            torch.nn.init.normal_(p, std=0.02)
    x, t = torch.randn(1, 3, 16, 16), torch.tensor([0.5])
    red, blue = (torch.tensor([encode(f"a {c} ball")]) for c in ("red", "blue"))
    before = m(x, t, red)
    assert not torch.allclose(before, m(x, t, blue))
    with torch.no_grad():
        m.text.embed.weight[PAD] += 5
    assert torch.allclose(before, m(x, t, red), atol=1e-5)


def test_every_parameter_learns():
    m = DotMind()
    opt = torch.optim.SGD(m.parameters(), 0.1)
    tok = torch.tensor([encode("a red ball")] * 8)
    for _ in range(4):  # zero-started layers wake up one after another
        opt.zero_grad()
        flow_loss(m, torch.rand(8, 3, 16, 16), tok, drop_text=0).backward()
        opt.step()
    assert [n for n, p in m.named_parameters() if p.grad is None or not p.grad.any()] == []


def test_sampler_follows_a_perfect_velocity():
    target = torch.rand(3, 3, 16, 16) * 2 - 1

    def perfect(x, t, tokens):
        return (target.repeat(2, 1, 1, 1) - x) / (1 - t.view(-1, 1, 1, 1))

    got = sample(perfect, torch.zeros(3, MAX_LEN, dtype=torch.long), steps=8)
    assert torch.allclose(got, target, atol=1e-4)


def test_movie_scorer_reads_real_clips():
    d = make_splits(dict(train=1500, val=10, heldout=300), seed=4)
    for part in (d["train"], d["heldout"]):
        got = score_movies(part["clips"], part["labels"])
        assert got["all"] == 1.0, got
    wrong = d["train"]["labels"].copy()
    wrong[:, 2] = (wrong[:, 2] + 1) % 6
    assert score_movies(d["train"]["clips"], wrong)["motion"] == 0
    shuffled = d["train"]["clips"][:, np.random.default_rng(0).permutation(8)]
    assert score_movies(shuffled, d["train"]["labels"])["motion"] < 0.5
    assert score_movies(np.zeros((6, 8, 16, 16), np.uint8), d["train"]["labels"][:6])["all"] == 0


def test_new_movie_model_draws_each_frame_like_the_picture_model():
    torch.manual_seed(0)
    picture = DotMind()
    for p in picture.parameters():
        if not p.any():
            torch.nn.init.normal_(p, std=0.02)
    movie = build(dict(picture.config, frames=8))
    movie.load_state_dict(picture.state_dict(), strict=False)
    x, t = torch.randn(2, 3, 8, 16, 16), torch.rand(2)
    tok = torch.tensor([encode("red ball blinking"), encode("a blue star rising")])
    got = movie(x, t, tok)
    for f in (0, 7):
        assert torch.allclose(got[:, :, f], picture(x[:, :, f], t, tok), atol=1e-5)
    assert size_mb(movie) < 20


def test_frames_affect_each_other_but_movies_do_not():
    torch.manual_seed(0)
    m = build(dict(frames=8))
    for p in m.parameters():
        if not p.any():
            torch.nn.init.normal_(p, std=0.05)
    x, t, tok = torch.randn(2, 3, 8, 16, 16), torch.rand(2), torch.tensor([encode("red ball")] * 2)
    y = x.clone()
    y[0, :, 0] += 1
    a, b = m(x, t, tok), m(y, t, tok)
    assert not torch.allclose(a[0, :, 7], b[0, :, 7]) and torch.allclose(a[1], b[1], atol=1e-5)


def test_storyboard_nudges_only_movies_that_have_one():
    torch.manual_seed(0)
    model = build(dict(frames=8, board=True)).eval()
    tok = torch.tensor([encode("a red ball moving left"), encode("a red ball moving right")])
    push = model.board.nudge(tok)
    assert push.shape == (2, 3, 8, 16, 16)
    assert push.mean(2).abs().max() < 1e-5  # says where things go, never what stays
    draw = lambda m, n: sample(m, tok, (3, 8, 16, 16), steps=4, nudge=n, generator=torch.Generator().manual_seed(0))
    assert not torch.allclose(draw(model, 12.0), draw(model, 0))
    old = build(dict(frames=8)).eval()  # files saved before storyboards existed
    assert old.board is None and torch.equal(draw(old, 12.0), draw(old, 0))
