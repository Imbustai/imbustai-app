// What the model cannot write, drawn by us: letters/hand.py in TypeScript, for
// previews. Accents over the bare letter, elisions joined by an apostrophe,
// full stops, commas, colons and semicolons after the ink, guillemets drawn.
// Retakes are not here: a preview shows the Hand as it writes.

import { strokes, type Ink, type Pen } from './model';

const X_HEIGHT = 0.123;
const FOLD: Record<string, string> = { '“': '"', '”': '"', '„': '"', '‘': "'", '’': "'", '—': '-', '–': '-', '…': '...' };
const GRAVE = '̀';
const ACUTE = '́';
const UMLAUT = '̈';
const OPEN = '«';
const CLOSE = '»';
const DOT = '.';
const COMMA = ',';
const COLON = ':';
const SEMI = ';';
const TRAILING: Record<string, string> = { '»': CLOSE, '.': DOT, ',': COMMA, ':': COLON, ';': SEMI };
const ELISION = /(?<=\p{L})['’](?=\p{L})/u;

interface Mark {
  index: number;
  kind: string;
}

/** The word the model can write, and the marks it must not try to. */
export function bare(word: string): [string, Mark[]] {
  let core = word.replace(/[».,:;]+$/, '');
  if (!core.replace(/^«+|«+$/g, '')) core = word;
  let out = '';
  const marks: Mark[] = [];
  for (const ch of core) {
    if (ch === OPEN || ch === CLOSE) {
      marks.push({ index: out.length, kind: ch });
      continue;
    }
    const parts = [...(FOLD[ch] ?? ch).normalize('NFD')];
    for (const a of parts.slice(1)) if (a === GRAVE || a === ACUTE || a === UMLAUT) marks.push({ index: out.length, kind: a });
    const first = parts.slice(0, 1).join('');
    out += /^[\x00-\x7f]*$/.test(first) ? first : '';
  }
  for (const ch of word.slice(core.length)) marks.push({ index: out.length, kind: TRAILING[ch] });
  return [out, marks];
}

function inkX(points: Ink): [number, number] {
  const ink = points.some((p) => p[2] === 1) ? points.filter((p) => p[2] === 1) : points;
  const xs = ink.map((p) => p[0]);
  return [Math.min(...xs), Math.max(...xs)];
}

function letterBox(points: Ink, word: string, index: number): [number, number] {
  const [lo, hi] = inkX(points);
  const weight = [...word].map((c) => ("iljtrf.,;:'!".includes(c) ? 0.45 : 'mwMW'.includes(c) ? 1.3 : 1.0));
  const total = weight.reduce((a, b) => a + b, 0) || 1;
  let start = lo + ((hi - lo) * weight.slice(0, index).reduce((a, b) => a + b, 0)) / total;
  const width = ((hi - lo) * weight[index]) / total;
  if (index === word.length - 1) start -= width * 0.1;
  return [start + width / 2, width];
}

function stroke(...pts: Array<[number, number]>): Ink {
  return [[...pts[0], 0], ...pts.map(([x, y]) => [x, y, 1]), [...pts[pts.length - 1], 0]];
}

function shift(ink: Ink, dx: number, dy = 0): Ink {
  return ink.map(([x, y, d]) => [x + dx, y + dy, d]);
}

function tittle(points: Ink, cx: number, w: number): [number, number] | null {
  let best: [number, [number, number]] | null = null;
  for (const [a, b] of strokes(points)) {
    const xy = points.slice(a, b);
    const xs = xy.map((p) => p[0]);
    const ys = xy.map((p) => p[1]);
    const size = b - a > 1 ? Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) : 0;
    const x = xs.reduce((s, v) => s + v, 0) / xs.length;
    if (Math.max(...ys) < -X_HEIGHT * 1.05 && size < 0.06 && Math.abs(x - cx) < 1.6 * w + 0.03) {
      if (!best || Math.abs(x - cx) < best[0]) best = [Math.abs(x - cx), [a, b]];
    }
  }
  return best && best[1];
}

function guillemet(anchor: number, kind: string): Ink {
  const [h, d, gap, mid] = [X_HEIGHT * 0.32, X_HEIGHT * 0.28, X_HEIGHT * 0.3, -X_HEIGHT * 0.5];
  const sign = kind === OPEN ? -1 : 1;
  const out: Ink = [];
  for (let k = 0; k < 2; k++) {
    const tip = anchor + sign * (gap + d + k * d * 0.95);
    out.push(...stroke([tip - sign * d, mid - h], [tip, mid], [tip - sign * d, mid + h]));
  }
  return out;
}

function dot(x: number): Ink {
  const r = X_HEIGHT * 0.05;
  return stroke([x, -r], [x + r, 0], [x, r * 0.6], [x - r * 0.6, 0], [x, -r]);
}

function comma(x: number): Ink {
  return stroke([x + 0.004, -0.004], [x + 0.008, 0.01], [x + 0.004, 0.028], [x - 0.012, 0.05]);
}

function apostrophe(x: number): Ink {
  const top = -X_HEIGHT * 1.75;
  return stroke([x + 0.006, top], [x + 0.008, top + 0.012], [x + 0.004, top + 0.03], [x - 0.008, top + 0.048]);
}

function elide(parts: Ink[]): Ink {
  const inked = parts.filter((p) => p.length);
  if (!inked.length) return [];
  let out = inked[0];
  for (const p of inked.slice(1)) {
    const x = inkX(out)[1] + 0.03;
    out = [...out, ...apostrophe(x), ...shift(p, x + 0.035 - inkX(p)[0])];
  }
  return out;
}

function marked(points: Ink, word: string, marks: Mark[]): Ink {
  if (!marks.length || !points.length) return points;
  let base = points;
  const extra: Ink[] = [];
  const all = () => [...base, ...extra.flat()];
  for (const m of marks) {
    if (Object.values(TRAILING).includes(m.kind) && m.index >= word.length) {
      const right = inkX(all())[1];
      const gap = X_HEIGHT * (m.kind === CLOSE ? 0.22 : 0.28);
      const x = right + gap;
      const high = -X_HEIGHT * 0.75;
      extra.push(
        m.kind === CLOSE ? guillemet(x - X_HEIGHT * 0.3, CLOSE)
          : m.kind === DOT ? dot(x)
            : m.kind === COMMA ? comma(x)
              : m.kind === COLON ? [...shift(dot(x), 0, high), ...dot(x)]
                : [...shift(dot(x + 0.004), 0, high), ...comma(x)],
      );
      continue;
    }
    if (m.kind === OPEN) {
      extra.push(guillemet(inkX(base)[0], OPEN));
      continue;
    }
    if (m.kind === CLOSE) {
      const [cx, w] = letterBox(base, word, Math.max(m.index - 1, 0));
      extra.push(guillemet(cx + w / 2, CLOSE));
      continue;
    }
    if (m.index >= word.length) continue;
    let [cx, w] = letterBox(base, word, m.index);
    if ('ij'.includes(word[m.index])) {
      const found = tittle(base, cx, w);
      if (found) {
        const [a, b] = found;
        const xs = base.slice(a, b).map((p) => p[0]);
        cx = xs.reduce((s, v) => s + v, 0) / xs.length;
        base = base.map((p, i) => (i >= a && i < b ? [p[0], p[1], 0] : p));
      }
    }
    const top = -X_HEIGHT * (word[m.index] === word[m.index].toUpperCase() && /[A-Z]/.test(word[m.index]) ? 2.35 : 1.45);
    if (m.kind === UMLAUT) {
      for (const dx of [-0.25 * w, 0.25 * w]) extra.push(shift(dot(cx + dx), 0, top));
      continue;
    }
    const length = X_HEIGHT * 0.55;
    const slant = 0.55 * length;
    const [a, b]: Array<[number, number]> = m.kind === GRAVE
      ? [[cx - slant / 2, top - length / 2], [cx + slant / 2, top + length / 2]]
      : [[cx - slant / 2, top + length / 2], [cx + slant / 2, top - length / 2]];
    extra.push(stroke(...Array.from({ length: 6 }, (_, k): [number, number] => [a[0] + ((b[0] - a[0]) * k) / 5, a[1] + ((b[1] - a[1]) * k) / 5])));
  }
  return all();
}

/**
 * One Ink per word of `text` in `writer`'s hand, marks drawn, as
 * letters/hand.py writes it without retakes. `onWords` sees the finished
 * words so far, as the pen goes.
 */
export function writeWords(pen: Pen, text: string, writer: string, onWords?: (words: Ink[]) => void): Ink[] {
  const words = text.split(/\s+/).filter(Boolean);
  const groups = words.map((w) => w.split(ELISION).map(bare));
  const units = groups.flat().map(([b]) => b);
  const finish = (written: Ink[]): Ink[] => {
    const out: Ink[] = [];
    let at = 0;
    for (const g of groups) {
      if (at + g.length > written.length) break;
      const ink = written.slice(at, at + g.length);
      out.push(elide(g.map(([b, m], i) => marked(ink[i] ?? [], b, m))));
      at += g.length;
    }
    return out;
  };
  const written = pen.write(units.map((u) => u || '.').join(' '), writer, onWords && ((so) => onWords(finish(so))));
  return finish(written);
}

export { X_HEIGHT };
