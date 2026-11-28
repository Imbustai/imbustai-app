"""Reading the ink back: TrOCR, a recogniser trained on real handwriting.

A Hand's model writes some words wrong (an n with a hump too many, «li» for
«ti»), and it cannot tell: its own ink is what it believes the word looks
like. So we ask a reader. TrOCR (Microsoft, MIT licence) learned on IAM, the
same kind of English cursive PenGPT learned from, and runs with onnxruntime
on any CPU: on the server as on a laptop, no GPU, no macOS.

A reader gives three things for a word's ink (`weigh`): what it reads,
letter by letter; how sure it is that the ink says what we meant, the log
probability of the intended word, which ranks variants of the same word even
when none reads perfectly; and how sure it is of what it read instead.
"""

from __future__ import annotations

import os

import numpy as np

from .hand import ROOT
import pen as pengpt

MODELS = os.path.join(ROOT, ".cache", "trocr")
REPO = "https://huggingface.co/Xenova/trocr-{name}-handwritten/resolve/{rev}/"
REVISIONS = {"small": "02bea33ca09a70e2e2d91140a7e6e1a729606a5b"}  # pinned: a new upload would change every reading
FILES = ["tokenizer.json", "onnx/encoder_model_quantized.onnx", "onnx/decoder_model_quantized.onnx"]
SIDE = 384  # TrOCR sees every image stretched to 384 x 384
START, BOS, PAD, EOS = 2, 0, 1, 2  # the decoder starts from </s>, as in training

# Ink as it is rasterised for the reader: pixels per model unit (x-height
# about 28 px, as in an IAM scan), the margin and the pen's radius.
SCALE, MARGIN, RADIUS = 230.0, 24, 1.6


def raster(points: np.ndarray) -> np.ndarray:
    """A word's ink as a grey image: black strokes on white."""
    if not len(points):
        return np.full((40, 40), 255, np.uint8)
    xy = points[:, :2] * SCALE
    xy = xy - (xy.min(0) - MARGIN)
    w, h = int(xy[:, 0].max() + MARGIN), int(xy[:, 1].max() + MARGIN)
    dots = []
    for a, b in pengpt.strokes(points):
        seg = xy[a:b]
        dots.append(seg[:1])
        for p, q in zip(seg[:-1], seg[1:]):
            n = max(2, int(np.hypot(*(q - p)) / 0.7))
            dots.append(p + (q - p) * np.linspace(0, 1, n)[:, None])
    at = np.rint(np.concatenate(dots)).astype(int)
    r = int(np.ceil(RADIUS))
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    disc = np.c_[xx.ravel(), yy.ravel()][(xx**2 + yy**2).ravel() <= RADIUS**2 + 0.5]
    px = (at[:, None, :] + disc[None]).reshape(-1, 2)
    px = px[(px[:, 0] >= 0) & (px[:, 0] < w) & (px[:, 1] >= 0) & (px[:, 1] < h)]
    img = np.full((h, w), 255, np.uint8)
    img[px[:, 1], px[:, 0]] = 0
    return img


def _weights(n_in: int, n_out: int) -> np.ndarray:
    """Linear resampling, widened when shrinking so no stroke is skipped (as PIL does)."""
    scale = n_in / n_out
    support = max(scale, 1.0)
    centre = (np.arange(n_out) + 0.5) * scale
    taps = np.arange(n_in) + 0.5
    w = np.clip(1 - np.abs(taps[None, :] - centre[:, None]) / support, 0, None)
    return w / w.sum(1, keepdims=True)


def pixels(images: list[np.ndarray]) -> np.ndarray:
    """Images as TrOCR takes them: (n, 3, 384, 384), scaled to [-1, 1]."""
    out = np.empty((len(images), 3, SIDE, SIDE), np.float32)
    for i, img in enumerate(images):
        h, w = img.shape
        sq = _weights(h, SIDE) @ img.astype(np.float32) @ _weights(w, SIDE).T
        out[i] = (sq / 255.0 - 0.5) / 0.5
    return out


def fetch(name: str) -> str:
    """The model's folder, downloaded on first use (small: 65 MB).

    Small, quantized, is the one in use: it reads this cursive about as well
    as macOS's recogniser picked retakes. Base, quantized (340 MB), read
    nonsense here; its full-precision weights are 1.3 GB, not tried."""
    import urllib.request

    folder = os.path.join(MODELS, name)
    for f in FILES:
        path = os.path.join(folder, f)
        if not os.path.exists(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
            urllib.request.urlretrieve(REPO.format(name=name, rev=REVISIONS[name]) + f, path + ".part")
            os.replace(path + ".part", path)
    return folder


class Reader:
    """One TrOCR model, loaded once."""

    def __init__(self, name: str = "small", batch: int = 16):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        folder = fetch(name)
        opts = ort.SessionOptions()
        opts.log_severity_level = 3
        def session(f):
            return ort.InferenceSession(os.path.join(folder, "onnx", f), opts, providers=["CPUExecutionProvider"])
        self.encoder = session("encoder_model_quantized.onnx")
        self.decoder = session("decoder_model_quantized.onnx")
        self.tokenizer = Tokenizer.from_file(os.path.join(folder, "tokenizer.json"))
        self.batch = batch

    def _encode(self, images: list[np.ndarray]) -> np.ndarray:
        return self.encoder.run(None, {"pixel_values": pixels(images)})[0]

    def _logits(self, ids: np.ndarray, hidden: np.ndarray) -> np.ndarray:
        return self.decoder.run(["logits"], {"input_ids": ids, "encoder_hidden_states": hidden})[0]

    def _read(self, hidden: np.ndarray, max_tokens: int) -> list[str]:
        ids = np.full((len(hidden), 1), START, np.int64)
        done = np.zeros(len(hidden), bool)
        for _ in range(max_tokens):
            nxt = self._logits(ids, hidden)[:, -1].argmax(-1)
            nxt[done] = PAD
            ids = np.c_[ids, nxt]
            done |= nxt == EOS
            if done.all():
                break
        return [self.tokenizer.decode([int(t) for t in row[1:] if t not in (BOS, PAD, EOS)]).strip() for row in ids]

    def _score(self, hidden: np.ndarray, texts: list[str]) -> list[float]:
        targets = [self.tokenizer.encode(t, add_special_tokens=False).ids + [EOS] for t in texts]
        ids = np.full((len(targets), max(map(len, targets))), PAD, np.int64)
        ids[:, 0] = START
        for i, t in enumerate(targets):
            ids[i, 1:len(t)] = t[:-1]
        logits = self._logits(ids, hidden)
        top = logits.max(-1, keepdims=True)
        logp = logits - top - np.log(np.exp(logits - top).sum(-1, keepdims=True))
        return [float(sum(logp[i, j, tok] for j, tok in enumerate(t))) for i, t in enumerate(targets)]

    def weigh(self, images: list[np.ndarray], texts: list[str]) -> list[tuple[str, float, float]]:
        """For each image: what the reader reads in it, the log probability that
        it says its text, and the log probability of what it read instead."""
        out = []
        for k in range(0, len(images), self.batch):
            hidden = self._encode(images[k:k + self.batch])
            batch = texts[k:k + self.batch]
            longest = max(len(self.tokenizer.encode(t, add_special_tokens=False).ids) for t in batch)
            reads = self._read(hidden, longest + 4)
            out += list(zip(reads, self._score(hidden, batch), self._score(hidden, [r or "." for r in reads])))
        return out
