"""Scores pictures against the known palette and sprites. No trained judge needed."""
import numpy as np

from .generate import SIZE
from .sprites import COLORS, MASKS, SHAPES, SPRITE


def _templates():
    """Every sprite, both ways round, at every position the generator allows."""
    masks, shape_ids = [], []
    for k, name in enumerate(SHAPES):
        for m in (MASKS[name], MASKS[name][:, ::-1]):
            for r in range(SPRITE - 2, SIZE + 3):
                for c in range(SPRITE - 2, SIZE + 3):
                    canvas = np.zeros((SIZE + 2 * SPRITE,) * 2, dtype=np.float32)
                    canvas[r:r + SPRITE, c:c + SPRITE] = m
                    masks.append(canvas[SPRITE:-SPRITE, SPRITE:-SPRITE].ravel())
                    shape_ids.append(k)
    return np.array(masks), np.array(shape_ids)


_MASKS, _SHAPE_IDS = _templates()


def read_pictures(pictures):
    """(N, 16, 16) palette indices -> colour ids, shape ids, overlap with the best sprite.

    Overlap is 1.0 for a perfect sprite. Blank or unnamed-colour pictures get colour -1.
    """
    pictures = np.asarray(pictures).reshape(len(pictures), -1)
    counts = np.stack([(pictures == i + 1).sum(1) for i in range(len(COLORS))], 1)
    colors = np.where(counts.max(1) > 0, counts.argmax(1), -1)
    on = (pictures > 0).astype(np.float32)
    both = on @ _MASKS.T
    iou = both / np.maximum(on.sum(1)[:, None] + _MASKS.sum(1) - both, 1)
    best = iou.argmax(1)
    return colors, _SHAPE_IDS[best], iou[np.arange(len(iou)), best]


def score(pictures, labels, min_overlap=0.8):
    """Fractions of pictures with the right colour, right clean shape, and both."""
    colors, shapes, overlap = read_pictures(pictures)
    labels = np.asarray(labels)
    color = colors == labels[:, 0]
    shape = (shapes == labels[:, 1]) & (overlap >= min_overlap)
    return dict(color=float(color.mean()), shape=float(shape.mean()),
                both=float((color & shape).mean()))
