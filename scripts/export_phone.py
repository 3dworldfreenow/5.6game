"""python scripts/export_phone.py   Turns the movie model into files a phone browser can run.

Writes phone/model.json (one guided sampling move, an ONNX file as base64 text, because
some page hosts refuse .onnx files) and phone/words.json. checkpoints/phone.onnx is the plain file.
"""
import argparse
import base64
import json
import sys
from pathlib import Path

import numpy as np
import onnx
import torch
from onnx import TensorProto, helper, numpy_helper

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotmind.model import build
from dotmind.sprites import PALETTE
from dotmind.tokenizer import MAX_LEN, VOCAB, encode

p = argparse.ArgumentParser()
p.add_argument("--checkpoint", type=Path, default=ROOT / "checkpoints/dotmind-movies.pt")
p.add_argument("--out", type=Path, default=ROOT / "phone")
a = p.parse_args()


class Move(torch.nn.Module):
    """The same move as dotmind.flow.sample: guidance 2, and a storyboard push of 12 while t < 0.18."""

    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, x, t, tokens):
        both = torch.cat([tokens, torch.zeros_like(tokens)])
        with_text, without = self.model(torch.cat([x, x]), t.repeat(2), both).chunk(2)
        push = 12.0 * self.model.board.nudge(tokens) * (t < 0.18).float()
        return without + 2.0 * (with_text - without) + push


def halve(model):
    """Stores big weights as fp16 with a cast back, so the file is half the size."""
    casts = []
    for w in list(model.graph.initializer):
        if w.data_type != TensorProto.FLOAT or np.prod(w.dims) < 256:
            continue
        small = numpy_helper.from_array(numpy_helper.to_array(w).astype(np.float16), w.name + "_half")
        model.graph.initializer.remove(w)
        model.graph.initializer.append(small)
        casts.append(helper.make_node("Cast", [small.name], [w.name], to=TensorProto.FLOAT))
    nodes = casts + list(model.graph.node)
    del model.graph.node[:]
    model.graph.node.extend(nodes)
    return model


torch.backends.mha.set_fastpath_enabled(False)
state = torch.load(a.checkpoint, map_location="cpu", weights_only=True)
model = build(state["config"]).eval()
model.load_state_dict(state["ema"])
a.out.mkdir(exist_ok=True)
file = a.checkpoint.with_name("phone.onnx")
example = (torch.randn(1, 3, 8, 16, 16), torch.tensor([0.1]), torch.tensor([encode("a red ball moving left")]))
torch.onnx.export(Move(model).eval(), example, file, input_names=["x", "t", "tokens"], output_names=["move"],
                  dynamo=True, external_data=False, opset_version=18)
onnx.save(halve(onnx.load(file)), file)
(a.out / "words.json").write_text(json.dumps(dict(words=VOCAB, length=MAX_LEN, palette=PALETTE.tolist())))
packed = a.out / "model.json"
packed.write_text(json.dumps(dict(onnx=base64.b64encode(file.read_bytes()).decode())))
print(packed, f"{packed.stat().st_size / 1e6:.1f} MB")
