# @imbustai/letters

Prints a Story's paper: the Letters a Character writes, **by hand**, and the cards the publisher puts in the envelope, **typeset**. Everything comes out as vectors at the real paper size.

The text is never written here. It comes from the Engine's seed (`packages/engine-<name>/seed/text/…`) or, for a Game, from its approved Letters in the database, in Letter Markdown, so the paper and the game say the same words.

A Letter comes out in two copies:

- **PDF, ink alone**: blue-black ink (the Hand's `style.ink`) and nothing behind it, so printed at home on any paper it leaves no edges. The Player and the admin download it from the Game; `letter_prints.ink` records the colour, as `hand` records the Hand.
- **SVG, ink only**: one file per sheet, no paper behind it, each line its own group (`riga-1`, …), in the same pen colour. For the admin: open it in Affinity, adjust stroke and colour, print on real paper.

## Setup

```bash
pnpm --filter @imbustai/letters run setup   # Python venv, PenGPT weights (6 MB) and the TrOCR reader (65 MB) into .cache/
pnpm --filter @imbustai/letters run voss    # prints/voss/00-introduzione.pdf (A5) and 01-lettera-voss.pdf (A4)
```

Needs Python 3.12+ and Google Chrome (or `CHROME=/path/to/chromium`), which prints the PDFs. Runs the same on macOS and Linux: PenGPT writes bit-identical ink on a Mac, on Linux ARM and on Linux x86.

## A Game's Letters

```bash
pnpm --filter @imbustai/letters prints --game <id> --letters 22,29           # read, retake, print and upload
pnpm --filter @imbustai/letters prints --game <id> --letters 22,29 --proof   # proof sheets, to check by eye
pnpm --filter @imbustai/letters prints --all --watch 60                      # the print worker
```

`prints` reads the Game's Letters, writes every Letter from a Character with a Hand (`characters` in `hands.json`, as `<story slug>/<character slug>`), uploads the PDF and the SVGs to the private `letter-prints` bucket and records them in `letter_prints`. The Player then sees «Scarica il PDF» on that Letter in the mailbox, once it has arrived; the admin sees `PDF` and `SVG foglio N` on the Game page. Dispatches and the Player's own Letters are never printed.

Before printing, every word is read back and the illegible ones are retaken (see *Retakes picked by reading* below); the retakes it picks are kept in `hand_retakes`, so the next Letter of that Hand starts with them. `--no-pick` prints the Hand as it writes.

A Letter already printed with the same text, Hand and code is skipped; change a retake in `hands.json` and the next run prints it again. Without `--letters` it prints every printable Letter of the Game. `--dry` writes the files under `prints/games/` (git-ignored: Game Letters stay out of this public repo) and uploads nothing, retakes included; `--force` prints again regardless. It reads the database credentials from the environment, or from `apps/website/.env`.

### The print worker

On the server the same command runs for ever: `prints --all --watch 60` looks every minute for approved Letters by a Character with a Hand that have no print yet, in every Game, and prints them. `Dockerfile` builds it (Node, Python, Chromium, the weights): on Coolify it is a second resource from this repo, next to the website, with the Dockerfile at `packages/letters/Dockerfile`, the repo root as build context, no port, and `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in its environment. A volume on `/app/packages/letters/.cache/strokes` keeps the ink cache across deploys. A Letter that fails is logged and not tried again with the same text until the worker restarts.

A long Letter written for the first time takes a few minutes (most of it writing and reading variants of illegible words); it is printed well before its `visible_from`, when the Player can open it.

## Commands

```bash
.venv/bin/python -m letters letter <file.md> --hand voss --out prints/x.pdf [--paper A4|A5] [--svg]
.venv/bin/python -m letters card <file.md> --story "L'ombra di Voss" --out prints/x.pdf [--paper A5]
.venv/bin/python -m letters audition --out hands.html --n 36 --seed 1     # many hands, one phrase, to choose from
.venv/bin/python -m letters proof <file.md> --hand voss --out proof.html   # every word under the text it should say
.venv/bin/python -m letters retake --hand voss --out retake.html word…     # seeds 1…8 of each word, side by side
```

## How a Letter is written

- **The pen** is [PenGPT](https://github.com/greydanus/pengpt) (Sam Greydanus, Apache-2.0): a 6M-parameter transformer that writes text as pen strokes in any of 1,192 hands. `vendor/pengpt/pen.py` is its numpy-only inference file, copied unchanged (see `vendor/pengpt/NOTICE`).
- **A Hand** (`hands.json`) is one PenGPT writer plus how that person sets a page: size, line spacing, margins, ink, paper colour. Each Character who writes by hand has one (`characters`). Writers have opaque ids; pick one with `audition`, and say in `about` why it suits the Character.
- **What the model cannot write, we draw** (`letters/hand.py`). PenGPT learned English: it writes «città» as nonsense, «l'ho» as «lHo», and often drops the full stop at the end of a word. So the model writes the bare word («citta») and the accent is drawn over the letter, as a person adds it after the word (on an *ì* the dot goes first); elisions are written as two words joined by an apostrophe; full stops, commas, colons and semicolons at the end of a word, and « », are drawn after the ink.
- **Retakes.** Greedy writing is deterministic, so a word the model gets wrong is wrong every time, and a cursive hand gets many wrong (it loses count of minims: «trasferimmmmento»). A retake writes the word alone, sampled with a seed, until it reads. By hand:
  1. `proof` lays out every word of the Letter, as written, under the word it should be. Reading ink against its label is quick; reading a cursive page is not.
  2. `retake` writes each bad word alone with seeds 1…8 (`--seeds 24` for more). Pick the seed that reads right.
  3. Put it in the hand's `retakes` in `hands.json`: `"word,": 6`. The key is the word exactly as in the text, punctuation included, and it applies wherever that word occurs.
  4. A long word no seed gets right can be written in pieces and joined, as a hand that lifts the pen: `"soprannumero.": "sopran|numero."`.
  
  Retakes belong to the Hand, not to one Letter, so each Letter needs fewer: the first Voss Letter in `x4xl0` needed about 150, two later ones about 250 more (`voss` now has about 390). With the strokes cached, each new pass takes seconds. Retakes in `hands.json` are a person's: they are never checked again and win over picked ones.
- **Retakes picked by reading** (`letters/read.py`, `letters/pick.py`): what the steps above do by eye, done by a recogniser so it runs unattended. [TrOCR](https://github.com/microsoft/unilm/tree/master/trocr) small (Microsoft, MIT; 65 MB, quantized ONNX, on onnxruntime: any CPU) reads every word as printed. A word it cannot read is written alone with seeds 1…16, four at a time, and the first variant that reads, and reads better than the ink in context, becomes the retake. TrOCR learned English and reads some good Italian ink a little wrong («Respondo», «november»), so ink counts as legible when the reading is at most one letter off and the reader does not much prefer it over the word; among variants, the one it finds likeliest to say the word wins. On three Voss Letters this flags 81% of the words a person retook (and 44% of the rest, which costs only time); its picks matched a person's eye about as often as macOS's recogniser, with about one in twenty worse than a person's pick. Words it still cannot read are listed in the run's log, to check with `proof`. Its readings can differ a little from one machine to another (onnxruntime's arithmetic, unlike PenGPT's ink), so a laptop and the server may pick slightly different retakes for the same Letter; once picked, they are kept. On Linux, in a 5-CPU container with nothing cached, Letter #22 of the Voss test Game (553 words) was read, retaken and printed in 4 minutes.
- **A signature never sits alone on a sheet**: a one-line signature that does not fit goes into the bottom margin, as a person squeezes it in; when it does not fit even there, the last line before it goes over to the new sheet with it.
- **The page** (`letters/page.py`): place and date on the right, salutation, indented paragraphs, signature, P.S.; baselines that drift a little, lines that tilt, sheets numbered «- 2 -» from the second. *Emphasis* is underlined.
- The model's raw strokes are cached in `.cache/strokes/` by hand and text: the first run of a long Letter takes a few minutes, every run after it (new retakes, layout, marks) about two seconds, and a Letter comes out the same every time.

## The Hand in the browser

`src/pen/` is the Hand in TypeScript, for previews: PenGPT's greedy inference (`model.ts`, from `vendor/pengpt/pen.py`, reading the same `hand.npz`), the marks `hand.py` draws (`hand.ts`: accents, elisions, punctuation, guillemets) and the page (`sheet.ts`: `letter.py`'s blocks and `page.py`'s lines). It writes the same ink as Python, to 10⁻¹⁶ (`src/pen/__tests__`, against fixtures written by Python), without retakes. In a browser it writes about a word every 0.7 s, so the Story page in the admin runs it in Web Workers and fills the preview in as it goes; the model reaches the browser through `/api/admin/pengpt`, since GitHub serves it without CORS.

## Which hand, which pen

`hands.json` says who writes by hand and how they set a page. A Story can give each of those Characters another PenGPT writer and another pen colour: the admin chooses them on the Story's page (`/admin/stories/<id>`, «Mani e penne», for engine-voss Stories), with a live preview, and they are kept in `story_hands`. `prints` uses them for every Letter printed afterwards (Letters already printed keep their ink); another writer drops the retakes chosen by eye, which belong to the Hand's own writer. With no choice, the Hand's own writer and `style.ink` apply.

## Hands

| Name | Character | Writer | Why |
|------|-----------|--------|-----|
| `voss` | Florian Voss (`voss-roma-1987/voss`) | `x4xl0` | A small, even, slanted cursive, joined and careful: a South Tyrolean schooled in two languages, taught to write properly, who still takes the time. |
