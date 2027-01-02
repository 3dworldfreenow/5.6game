"""Scores pictures and movies against the known palette and sprites. No trained judge needed."""
import numpy as np

from .generate import MOTIONS, SIZE
from .sprites import COLORS, MASKS, SHAPES, SPRITE


def _templates():
    """Every sprite, both ways round, at every position the generator allows."""
    masks, shape_ids, spots = [], [], []
    for k, name in enumerate(SHAPES):
        for m in (MASKS[name], MASKS[name][:, ::-1]):
            for r in range(SPRITE - 2, SIZE + 3):
                for c in range(SPRITE - 2, SIZE + 3):
                    canvas = np.zeros((SIZE + 2 * SPRITE,) * 2, dtype=np.float32)
                    canvas[r:r + SPRITE, c:c + SPRITE] = m
                    masks.append(canvas[SPRITE:-SPRITE, SPRITE:-SPRITE].ravel())
                    shape_ids.append(k)
                    spots.append((r, c))
    return np.array(masks), np.array(shape_ids), np.array(spots)


_MASKS, _SHAPE_IDS, _SPOTS = _templates()


def read_pictures(pictures, with_spots=False):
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
    found = colors, _SHAPE_IDS[best], iou[np.arange(len(iou)), best]
    return (*found, _SPOTS[best]) if with_spots else found


def score(pictures, labels, min_overlap=0.8):
    """Fractions of pictures with the right colour, right clean shape, and both."""
    colors, shapes, overlap = read_pictures(pictures)
    labels = np.asarray(labels)
    color = colors == labels[:, 0]
    shape = (shapes == labels[:, 1]) & (overlap >= min_overlap)
    return dict(color=float(color.mean()), shape=float(shape.mean()),
                both=float((color & shape).mean()))


def name_motion(visible, spots):
    """Motion id from which frames show a sprite and where it is, or -1 if unclear."""
    y, x = spots[visible].T if visible.any() else (np.zeros(1), np.zeros(1))
    wide, tall = np.ptp(x), np.ptp(y)
    if not visible.all():
        found = "blink" if 3 <= visible.sum() <= 5 and wide <= 1 and tall <= 1 else None
    elif wide <= 1 and tall >= 3 and np.diff(y).min() < 0 < np.diff(y).max():
        found = "bounce"
    elif tall <= 1 and wide >= 2 and (np.diff(x) <= 0).all():
        found = "left"
    elif tall <= 1 and wide >= 2 and (np.diff(x) >= 0).all():
        found = "right"
    elif wide <= 1 and tall >= 2 and (np.diff(y) <= 0).all():
        found = "up"
    elif wide <= 1 and tall >= 2 and (np.diff(y) >= 0).all():
        found = "down"
    else:
        found = None
    return MOTIONS.index(found) if found else -1


def score_movies(clips, labels, min_overlap=0.8):
    """Like score, for (N, T, 16, 16). At most one visible frame may be wrong or messy."""
    clips, labels = np.asarray(clips), np.asarray(labels)
    n, t = clips.shape[:2]
    parts = read_pictures(clips.reshape(n * t, *clips.shape[2:]), with_spots=True)
    colors, shapes, overlap, spots = (p.reshape(n, t, *p.shape[1:]) for p in parts)
    visible = colors >= 0
    enough = np.maximum(visible.sum(1) - 1, 1)
    color = (visible & (colors == labels[:, :1])).sum(1) >= enough
    shape = (visible & (shapes == labels[:, 1:2]) & (overlap >= min_overlap)).sum(1) >= enough
    motion = np.array([name_motion(v, s) for v, s in zip(visible, spots)]) == labels[:, 2]
    return dict(color=float(color.mean()), shape=float(shape.mean()), motion=float(motion.mean()),
                all=float((color & shape & motion).mean()))
