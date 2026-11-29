"""Retakes picked by reading: every word of a Letter read back as the Hand
wrote it, and the ones the reader cannot make out written again, alone, until
one reads.

This is what a person did by eye on proof sheets, done by a recogniser
(read.py) so it runs on the server, unattended, after a Letter is approved.
A person still has the last word: the retakes in hands.json are trusted and
never checked, and win over picked ones.

The reader learned English, so it reads some Italian words a little wrong
however well they are written («Respondo», «november»). Ink is legible when
what the reader reads is at most one letter off the word and the reader does
not much prefer its reading over the word (`doubt`, 0 when it reads the
word): a reader that hesitates between «Rispondo» and «Respondo» saw good
ink; one sure of «commission» for «cominciare» did not. Among variants of
one word, the one the reader finds likeliest to say it (`score`) wins.

Measured on three Voss Letters (2,482 words, 694 of them retaken by eye):
this flags 81% of the words a person retook, and 44% of the others. A flag
only costs time: a word is replaced only by a variant that reads, or reads
clearly better than the ink in context. Of 241 words a person had to retake,
212 have a variant among 16 that reads, most often among the first four.
"""

from __future__ import annotations

import os
import unicodedata
from dataclasses import dataclass
from multiprocessing import get_context

import numpy as np

from .hand import Hand
from .letter import blocks
from .read import Reader, raster

SEEDS = 16        # variants tried for a word, at most
ROUND = 4         # variants written and read together; the search ends with the first round that has a legible one
MIN_LETTERS = 3   # shorter words are not judged: alone, «ti» and «li» look the same to a reader
OFF = 1           # letters what the reader reads may differ from the word by, for ink to count as legible
DOUBT = 3.0       # nats the reader may prefer its own reading over the word, too
GAIN = 2.0        # nats an illegible variant must beat the ink in context by, to replace it all the same


def target(token: str) -> str:
    """The word as a reader should read it: no guillemets, no punctuation after it."""
    return token.strip("«»\"'").rstrip(".,;:!?»\"")


def letters_of(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if c.isalpha() and c.isascii())


def distance(a: str, b: str) -> int:
    """Letters to change, add or drop to turn a into b."""
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


@dataclass(frozen=True)
class Reading:
    read: str     # what the reader read
    off: int      # letters between what it read and the word
    score: float  # log probability that the ink says the word
    doubt: float  # how much likelier the reader finds its own reading: 0 when it reads the word

    def legible(self) -> bool:
        return self.off <= OFF and self.doubt <= DOUBT

    def better_than(self, other: "Reading") -> bool:
        return (not self.legible(), -self.score) < (not other.legible(), -other.score)


def readings(reader: Reader, inks: list[np.ndarray], words: list[str]) -> list[Reading]:
    """How the reader reads each ink, against the word it should say."""
    out = []
    for k in range(0, len(inks), reader.batch):
        texts = [target(w) for w in words[k:k + reader.batch]]
        for (read, score, alt), t in zip(reader.weigh([raster(p) for p in inks[k:k + reader.batch]], texts), texts):
            off = distance(letters_of(read), letters_of(t))
            out.append(Reading(read, off, score, 0.0 if off == 0 else max(alt - score, 0.0)))
    return out


def _variant(job: tuple) -> np.ndarray:
    writer, temperature, top_k, seed, word, retake = job
    return Hand(writer, temperature, top_k, seed, {word: retake}).write(word)[0]


@dataclass(frozen=True)
class Picked:
    retake: int
    reading: Reading


def pick(markdown: str, hand: Hand, reader: Reader, workers: int | None = None) -> tuple[dict[str, Picked], dict]:
    """Retakes for the words of `markdown` that do not read, and a report.

    Words that already have a retake in `hand` are trusted. Each other word is
    read as printed, in context, and judged by its worst place. A word that
    does not read is written alone with seeds 1, 2, … in rounds; the search
    ends with the first round that has a variant that reads, and the likeliest
    of them wins. When none reads, the best variant replaces the ink only if
    it is clearly likelier; the word is reported as unread either way.
    """
    places: dict[str, list[np.ndarray]] = {}
    for b in blocks(markdown):
        for token, ink in zip(b.text.split(), hand.write(b.text)):
            if token in hand.retakes or len(letters_of(target(token))) < MIN_LETTERS:
                continue
            places.setdefault(token, []).append(ink)
    tokens = [t for t, inks in places.items() for _ in inks]
    worst: dict[str, Reading] = {}
    for token, r in zip(tokens, readings(reader, [p for inks in places.values() for p in inks], tokens)):
        if token not in worst or worst[token].better_than(r):
            worst[token] = r
    illegible = [t for t, r in worst.items() if not r.legible()]

    todo, best, picked = list(illegible), {}, {}
    if todo:
        with get_context("spawn").Pool(workers or max(1, (os.cpu_count() or 2) - 1)) as pool:
            for start in range(1, SEEDS + 1, ROUND):
                jobs = [(t, s) for t in todo for s in range(start, min(start + ROUND, SEEDS + 1))]
                inks = pool.map(_variant, [(hand.writer, hand.temperature, hand.top_k, hand.seed, t, s) for t, s in jobs])
                for (t, s), r in zip(jobs, readings(reader, inks, [t for t, _ in jobs])):
                    if t not in best or r.better_than(best[t].reading):
                        best[t] = Picked(s, r)
                for t in list(todo):
                    if best[t].reading.legible():
                        picked[t] = best[t]
                        todo.remove(t)
                if not todo:
                    break
    for t in todo:
        if best[t].reading.score > worst[t].score + GAIN:
            picked[t] = best[t]
    return picked, {"checked": len(worst), "illegible": len(illegible), "picked": len(picked), "unread": todo}
