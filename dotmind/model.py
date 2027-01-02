"""Text encoder and U-Net for pictures (B, 3, H, W), and the same with motion for movies (B, 3, T, H, W)."""
import math

import torch
import torch.nn as nn
import torch.nn.functional as F

from .tokenizer import MAX_LEN, PAD, VOCAB


class TextEncoder(nn.Module):
    """Turns tokens into one vector per word, plus a start vector that sums up the caption."""

    def __init__(self, dim=128, layers=2, heads=4):
        super().__init__()
        self.embed = nn.Embedding(len(VOCAB), dim)
        self.start = nn.Parameter(torch.randn(1, 1, dim) * 0.02)
        self.position = nn.Parameter(torch.randn(1, MAX_LEN + 1, dim) * 0.02)
        layer = nn.TransformerEncoderLayer(dim, heads, 4 * dim, 0.0, "gelu",
                                           batch_first=True, norm_first=True)
        self.layers = nn.TransformerEncoder(layer, layers, nn.LayerNorm(dim),
                                            enable_nested_tensor=False)

    def forward(self, tokens):
        x = torch.cat([self.start.expand(len(tokens), -1, -1), self.embed(tokens)], 1)
        # The start vector is never masked, so an empty caption still works.
        mask = F.pad(tokens == PAD, (1, 0), value=False)
        return self.layers(x + self.position, src_key_padding_mask=mask), mask


class ResBlock(nn.Module):
    """Two convolutions, scaled and shifted by the time and caption vector."""

    def __init__(self, cin, cout, cond):
        super().__init__()
        self.norm1, self.conv1 = nn.GroupNorm(8, cin), nn.Conv2d(cin, cout, 3, padding=1)
        self.norm2, self.conv2 = nn.GroupNorm(8, cout), nn.Conv2d(cout, cout, 3, padding=1)
        self.cond = nn.Linear(cond, 2 * cout)
        self.skip = nn.Conv2d(cin, cout, 1) if cin != cout else nn.Identity()
        nn.init.zeros_(self.conv2.weight)
        nn.init.zeros_(self.conv2.bias)

    def forward(self, x, cond):
        h = self.conv1(F.silu(self.norm1(x)))
        scale, shift = self.cond(cond)[:, :, None, None].chunk(2, 1)
        h = self.conv2(F.silu(self.norm2(h) * (1 + scale) + shift))
        return self.skip(x) + h


class AttentionBlock(nn.Module):
    """Pixels look at each other, then at the words."""

    def __init__(self, dim, text, heads=4):
        super().__init__()
        self.norm1, self.norm2, self.norm3 = (nn.LayerNorm(dim) for _ in range(3))
        self.pixels = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.words = nn.MultiheadAttention(dim, heads, kdim=text, vdim=text, batch_first=True)
        self.mlp = nn.Sequential(nn.Linear(dim, 2 * dim), nn.GELU(), nn.Linear(2 * dim, dim))

    def forward(self, x, text, mask):
        b, c, h, w = x.shape
        y = x.flatten(2).transpose(1, 2)
        n = self.norm1(y)
        y = y + self.pixels(n, n, n, need_weights=False)[0]
        y = y + self.words(self.norm2(y), text, text, key_padding_mask=mask, need_weights=False)[0]
        y = y + self.mlp(self.norm3(y))
        return y.transpose(1, 2).reshape(b, c, h, w)


class Stage(nn.Module):
    def __init__(self, cin, cout, cond, text, attention):
        super().__init__()
        self.res = ResBlock(cin, cout, cond)
        self.attn = AttentionBlock(cout, text) if attention else None

    def forward(self, x, cond, text, mask):
        x = self.res(x, cond)
        return self.attn(x, text, mask) if self.attn else x


class DotMind(nn.Module):
    """Predicts the velocity that carries noise (t=0) to a picture (t=1)."""

    def __init__(self, widths=(64, 128, 192), text=128, cond=256, size=16):
        super().__init__()
        self.config = dict(widths=tuple(widths), text=text, cond=cond, size=size)
        self.text = TextEncoder(text)
        self.time = nn.Sequential(nn.Linear(64, cond), nn.SiLU(), nn.Linear(cond, cond))
        self.summary = nn.Linear(text, cond)
        a, b, c = widths
        args = (cond, text)
        self.inp = nn.Conv2d(3, a, 3, padding=1)
        self.position = nn.Parameter(torch.zeros(1, a, size, size))
        self.down1 = Stage(a, a, *args, False)
        self.down2 = Stage(a, b, *args, True)
        self.mid = nn.ModuleList([Stage(b, c, *args, True), Stage(c, c, *args, True)])
        self.up2 = Stage(c + b, b, *args, True)
        self.up1 = Stage(b + a, a, *args, False)
        self.out = nn.Sequential(nn.GroupNorm(8, a), nn.SiLU(), nn.Conv2d(a, 3, 3, padding=1))
        nn.init.zeros_(self.out[-1].weight)
        nn.init.zeros_(self.out[-1].bias)

    def run(self, name, stage, x, rest):
        return stage(x, *rest)

    def forward(self, x, t, tokens, frames=1):
        text, mask = self.text(tokens)
        freq = torch.exp(torch.linspace(0, math.log(1000), 32, device=x.device))
        angle = t[:, None] * freq
        cond = F.silu(self.time(torch.cat([angle.sin(), angle.cos()], 1)) + self.summary(text[:, 0]))
        rest = tuple(r.repeat_interleave(frames, 0) for r in (cond, text, mask))
        h1 = self.run("down1", self.down1, self.inp(x) + self.position, rest)
        h2 = self.run("down2", self.down2, F.avg_pool2d(h1, 2), rest)
        h = F.avg_pool2d(h2, 2)
        for i, stage in enumerate(self.mid):
            h = self.run(f"mid{i}", stage, h, rest)
        h = self.run("up2", self.up2, torch.cat([F.interpolate(h, scale_factor=2.0), h2], 1), rest)
        h = self.run("up1", self.up1, torch.cat([F.interpolate(h, scale_factor=2.0), h1], 1), rest)
        return self.out(h)


def frame_code(frames, dim):
    """A fixed wave pattern that tells every frame its place in the movie."""
    t = torch.arange(frames)[:, None] / frames * math.pi
    k = torch.arange(1, dim // 2 + 1) % frames + 1
    return torch.cat([(t * k).sin(), (t * k).cos()], 1)


class MotionBlock(nn.Module):
    """Frames look at each other. Starts as a no-op, so picture skills are kept.

    joint=True compares every spot in every frame, which lets a sprite be followed as it
    moves. It is only affordable on the smallest grid; elsewhere a spot sees itself over time.
    """

    def __init__(self, dim, frames, joint, heads=4):
        super().__init__()
        self.frames, self.joint = frames, joint
        self.norm = nn.LayerNorm(dim)
        self.when = nn.Parameter(frame_code(frames, dim))
        self.where = nn.Parameter(torch.randn(16, 1, dim) * 0.5) if joint else None
        self.attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.out = nn.Linear(dim, dim)
        nn.init.zeros_(self.out.weight)
        nn.init.zeros_(self.out.bias)

    def forward(self, x):
        bt, c, h, w = x.shape
        f, spots = self.frames, h * w
        y = x.view(-1, f, c, spots).permute(0, 3, 1, 2)  # batch, spot, frame, channel
        n = self.norm(y) + self.when
        if self.joint:
            n = (n + self.where).reshape(-1, spots * f, c)
        else:
            n = n.reshape(-1, f, c)
        y = self.out(self.attn(n, n, n, need_weights=False)[0])
        return x + y.view(-1, spots, f, c).permute(0, 2, 3, 1).reshape(bt, c, h, w)


class Storyboard(nn.Module):
    """Reads a caption and sketches the average movie for it: a blur showing where things go.

    In pure noise the movie model hardly notices "left" or "right", yet that is when the
    direction gets fixed. This small part learns it separately, without any noise.
    """

    def __init__(self, frames=8, size=16, dim=64, hidden=192):
        super().__init__()
        self.frames, self.size = frames, size
        self.text = TextEncoder(dim, layers=1)
        self.draw = nn.Sequential(nn.Linear(dim, hidden), nn.GELU(), nn.Linear(hidden, hidden), nn.GELU(),
                                  nn.Linear(hidden, 3 * frames * (size // 2) ** 2))

    def forward(self, tokens):
        b, half = len(tokens), self.size // 2
        y = self.draw(self.text(tokens)[0][:, 0]).view(b, 3 * self.frames, half, half)
        y = F.interpolate(y, scale_factor=2.0, mode="bilinear")
        return y.view(b, 3, self.frames, self.size, self.size)

    def nudge(self, tokens):
        """Only what changes over time: the sketch minus its own average frame."""
        y = self(tokens)
        return y - y.mean(2, keepdim=True)


class DotMindMovie(DotMind):
    """DotMind with a motion block after every stage, and the frame number told to each."""

    def __init__(self, frames=8, board=True, **config):
        super().__init__(**config)
        self.config.update(frames=frames, board=board)
        self.board = Storyboard(frames, self.config["size"]) if board else None
        a, b, c = self.config["widths"]
        dims = dict(down1=a, down2=b, mid0=c, mid1=c, up2=b, up1=a)
        self.motion = nn.ModuleDict({k: MotionBlock(d, frames, k in ("mid0", "mid1"))
                                     for k, d in dims.items()})
        # Frame number and caption together decide where things should be in this frame.
        cond, text = self.config["cond"], self.config["text"]
        self.register_buffer("code", frame_code(frames, 64), persistent=False)
        self.motion["frame"] = nn.Sequential(nn.Linear(64 + text, cond), nn.SiLU(), nn.Linear(cond, cond))
        nn.init.zeros_(self.motion["frame"][-1].weight)
        nn.init.zeros_(self.motion["frame"][-1].bias)

    def run(self, name, stage, x, rest):
        cond, text, mask = rest
        code = self.code.repeat(len(x) // len(self.code), 1)
        cond = cond + self.motion["frame"](torch.cat([code, text[:, 0]], 1))
        return self.motion[name](stage(x, cond, text, mask))

    def forward(self, x, t, tokens):
        b, c, f, h, w = x.shape
        y = super().forward(x.transpose(1, 2).reshape(b * f, c, h, w), t, tokens, f)
        return y.view(b, f, c, h, w).transpose(1, 2)


def build(config):
    """Makes the right model for a saved config."""
    if "frames" not in config:
        return DotMind(**config)
    return DotMindMovie(**{"board": False, **config})  # older movie files have no storyboard


def size_mb(model, bytes_each=2):
    """Size on disk in MB; 2 bytes per number means fp16."""
    return sum(p.numel() for p in model.parameters()) * bytes_each / 1e6
