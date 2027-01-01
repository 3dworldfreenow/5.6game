"""Word-level tokenizer whose vocabulary comes from the caption grammar."""
import re

from .generate import MOTION_WORDS, SHAPE_WORDS, SPEED_WORDS, TEMPLATES
from .sprites import COLORS

PAD, UNK = 0, 1
MAX_LEN = 20


def words(text):
    return re.findall(r"[a-z]+", text.lower())


_grammar = [re.sub(r"{.}", " ", t) for t in TEMPLATES] + COLORS + list(SPEED_WORDS.values())
for _group in (*SHAPE_WORDS.values(), *MOTION_WORDS.values()):
    _grammar += _group
VOCAB = ["<pad>", "<unk>"] + sorted({w for text in _grammar for w in words(text)})
_IDS = {w: i for i, w in enumerate(VOCAB)}


def encode(text):
    ids = [_IDS.get(w, UNK) for w in words(text)][:MAX_LEN]
    return ids + [PAD] * (MAX_LEN - len(ids))


def decode(ids):
    return " ".join(VOCAB[i] for i in ids if i != PAD)
