"""PyTorch dataset, plus conversion between palette indices and model input."""
import numpy as np
import torch
from torch.utils.data import DataLoader, Dataset

from .sprites import PALETTE
from .tokenizer import encode

_PAL = torch.tensor(PALETTE, dtype=torch.float32) / 127.5 - 1


def to_rgb(indices):
    """(..., T, H, W) palette indices -> (..., 3, T, H, W) floats in [-1, 1]."""
    return _PAL.to(indices.device)[indices.long()].movedim(-1, -4)


def to_indices(rgb):
    """Snaps (..., 3, T, H, W) model output to the nearest palette colours."""
    pixels = rgb.movedim(-4, -1).float()
    flat = torch.cdist(pixels.reshape(-1, 3), _PAL.to(rgb.device)).argmin(-1)
    return flat.reshape(pixels.shape[:-1]).to(torch.uint8)


class ClipDataset(Dataset):
    """Training picks one of each clip's captions at random; evaluation uses the first."""

    def __init__(self, path, train):
        with np.load(path) as f:
            self.clips = torch.from_numpy(f["clips"])
            self.labels = torch.from_numpy(f["labels"]).long()
            self.captions = f["captions"]
        self.tokens = torch.tensor([[encode(c) for c in row] for row in self.captions.tolist()])
        self.train = train

    def __len__(self):
        return len(self.clips)

    def __getitem__(self, i):
        k = int(torch.randint(self.tokens.shape[1], ())) if self.train else 0
        return dict(video=to_rgb(self.clips[i]), tokens=self.tokens[i, k], labels=self.labels[i])


def make_loader(path, batch_size=128, train=True, **kwargs):
    return DataLoader(ClipDataset(path, train), batch_size, shuffle=train,
                      drop_last=train, **kwargs)
