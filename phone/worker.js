// Runs the AI away from the page, so the page stays smooth.
import * as ort from "./runtime.js";

const FILES = { wasm: ["./runtime.wasm", 14.85e6], model: ["./model.json", 17.1e6] };
const got = { wasm: 0, model: 0 };

async function load(name) {
  const [url, size] = FILES[name];
  const answer = await fetch(new URL(url, import.meta.url));
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  const reader = answer.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got[name] += value.length;
    const all = FILES.wasm[1] + FILES.model[1];
    postMessage({ loading: Math.min(0.99, (got.wasm + got.model) / all) });
  }
  return new Blob(parts);
}

const ready = (async () => {
  const [wasm, model] = await Promise.all([load("wasm"), load("model")]);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = await wasm.arrayBuffer();
  const text = atob(JSON.parse(await model.text()).onnx);
  const bytes = Uint8Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
  const session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  postMessage({ ready: true });
  return session;
})();
ready.catch(e => postMessage({ error: String(e.message || e) }));

const SHAPE = [1, 3, 8, 16, 16], STEPS = 16;
function noise(n) {
  return Float32Array.from({ length: n }, () =>
    Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()));
}

onmessage = async ({ data: { id, tokens } }) => {
  try {
    const session = await ready, x = noise(3 * 8 * 16 * 16);
    const words = new ort.Tensor("int64", BigInt64Array.from(tokens, BigInt), [1, tokens.length]);
    const start = performance.now();
    for (let i = 0; i < STEPS; i++) {
      const { move } = await session.run({
        x: new ort.Tensor("float32", x, SHAPE),
        t: new ort.Tensor("float32", [i / STEPS], [1]),
        tokens: words,
      });
      for (let k = 0; k < x.length; k++) x[k] += move.data[k] / STEPS;
      postMessage({ id, step: i + 1, steps: STEPS, x: x.slice(), seconds: (performance.now() - start) / 1000 });
    }
  } catch (e) {
    postMessage({ id, error: String(e.message || e) });
  }
};
