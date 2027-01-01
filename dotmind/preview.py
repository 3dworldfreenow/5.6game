"""Saves clips as animated GIFs."""
import numpy as np
from PIL import Image

from .sprites import PALETTE


def save_gif(clips, path, columns=8, scale=6, ms=150, palette=PALETTE):
    """Tiles clips shaped (N, T, H, W) into one looping GIF."""
    clips = np.asarray(clips)
    n, t, h, w = clips.shape
    rows = -(-n // columns)
    sheet = np.full((t, rows * (h + 1), columns * (w + 1)), 9, dtype=np.uint8)
    for i, clip in enumerate(clips):
        r, c = divmod(i, columns)
        sheet[:, r * (h + 1):r * (h + 1) + h, c * (w + 1):c * (w + 1) + w] = clip
    frames = [Image.fromarray(palette[f].repeat(scale, 0).repeat(scale, 1)) for f in sheet]
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=ms, loop=0)
