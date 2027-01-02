# DotMind AI

A 30-day project to build a tiny (5–20 MB) text-to-pixel-movie model in PyTorch that runs offline.

**Status:** text-to-picture works: after 10,000 steps, 99% of test pictures have the right colour and a clean shape. The trained model is `weights/dotmind-sprites.pt`. Text-to-movie works too: about 86–90% of movies with new combinations move the right way. Blinking is the weakest at about 67%.

![Random training clips](previews/train.gif)

## Run it

```bash
pip install -r requirements.txt
python scripts/make_dataset.py     # writes data/*.npz and previews/*.gif
python -m pytest -q
python scripts/train_images.py --overfit 32 --steps 400   # bug check, works on a CPU
python scripts/train_images.py                            # full training, use a GPU
python scripts/draw.py "a red star" "blue fish"
python scripts/draw.py "a red star" --each 1 --big 480    # also saves a 480x480 PNG
python scripts/export.py                                  # small 9 MB model file
```

Open in Colab: [dataset](https://colab.research.google.com/github/3dworldfreenow/5.6game/blob/dotmind-ai/notebooks/01_dataset.ipynb) · [pictures](https://colab.research.google.com/github/3dworldfreenow/5.6game/blob/dotmind-ai/notebooks/02_train_images.ipynb) · [movies](https://colab.research.google.com/github/3dworldfreenow/5.6game/blob/dotmind-ai/notebooks/03_train_movies.ipynb)

## Data

Each clip is 8 frames of 16×16 palette indices, showing one sprite.

- 8 colours × 8 shapes × 6 motions = 384 combinations, each slow or fast
- Every clip has 3 captions; about half of the captions mention the speed

| Split | Clips | Contents |
|---|---|---|
| train | 20,000 | 336 combinations |
| val | 1,000 | The same combinations, different clips |
| heldout | 1,000 | 48 combinations that training never shows |

Training sees every colour+shape, colour+motion and shape+motion pair, so `heldout`
tests whether the model can combine ideas it already knows.

## People

![People walking, waving, jumping and dancing](previews/humans.gif)

`dotmind/human.py` draws full 32×32 people who walk, wave, jump, dance or stand, with
captions for shirt, trousers and hair. The model does not train on them yet: that needs
the motion layers and the 32×32 step.

`mobile/index.html` is a full-screen phone page that plays these people from a typed sentence.
It is drawn by code, not by the model. Rebuild it with `python scripts/make_mobile.py`.

## Model

4.4M parameters, 8.9 MB in fp16. A 2-layer transformer reads the caption, and a U-Net
turns noise into a 16×16 picture, trained with flow matching. Pictures are scored exactly
by matching them against the known sprites (`dotmind/score.py`).

The movie model adds attention across the 8 frames after every stage (5.5M parameters,
11.1 MB in fp16). It starts from the picture model and gives the same drawings until it learns to move.

It also has a small storyboard (0.4M parameters) that reads the caption and sketches the average
movie for it. That sketch steers the first, noisiest sampling steps, where the direction gets
fixed. Without it, left/right and up/down came out almost like a coin flip.

## Layout

- `dotmind/sprites.py`: palette and sprites
- `dotmind/generate.py`: motions, captions, splits
- `dotmind/tokenizer.py`: word-level vocabulary
- `dotmind/data.py`: PyTorch dataset and palette conversion
- `dotmind/preview.py`: GIF export
- `dotmind/model.py`: text encoder and U-Net
- `dotmind/flow.py`: training loss and sampler
- `dotmind/score.py`: colour and shape accuracy

## On a phone

`phone/` is a web page that runs the movie model inside the browser, with no server doing the work.
Build its data files, then serve the folder:

```
pip install onnx onnxscript
python scripts/export_phone.py --checkpoint checkpoints/dotmind-movies.pt
npm pack onnxruntime-web@1.31.1 && tar xzf onnxruntime-web-1.31.1.tgz
cp package/dist/ort.wasm.bundle.min.mjs phone/runtime.js
cp package/dist/ort-wasm-simd-threaded.wasm phone/runtime.wasm
python -m http.server -d phone
```
