// A Letter's page for previews: letters/letter.py (blocks) and letters/page.py
// (setting lines, drawing the sheet) in TypeScript. Same rules, same sizes in
// mm; the small irregularities (tilt, drifting baseline) come from another
// random source, so a preview's lines wander a little differently.

import { strokes, type Ink } from './model';
import { X_HEIGHT } from './hand';

export const PAPER = { A4: [210, 297], A5: [148, 210] } as const;

export interface SheetStyle {
  paper: keyof typeof PAPER;
  x_height: number;
  line: number;
  margin: [number, number, number, number];
  indent: number;
  space: number;
  ink: string;
  width: number;
  slant: number;
  drift: number;
  tilt: number;
  seed: number;
}

export const DEFAULT_STYLE: SheetStyle = {
  paper: 'A4', x_height: 2.6, line: 9.0, margin: [24, 20, 22, 24], indent: 12, space: 0.17,
  ink: '#1c2a5c', width: 0.42, slant: 0, drift: 0.6, tilt: 0.5, seed: 7,
};

/** A Hand's style from hands.json, over page.py's defaults. */
export function sheetStyle(style: Partial<SheetStyle> | undefined): SheetStyle {
  return { ...DEFAULT_STYLE, ...(style ?? {}) } as SheetStyle;
}

export interface Block {
  text: string;
  align: 'left' | 'right' | 'signature';
  indent: boolean;
  gapBefore: number;
  underline: Set<number>;
}

const DATE = /^[A-ZÀ-Ý][\p{L}\d_' ]+, (lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|\d)/iu;
const INITIALS = /^(?:[A-Z]\.\s?){1,2}$/;

function wordsWithEmphasis(text: string): [string, Set<number>] {
  const out: string[] = [];
  const under = new Set<number>();
  let inside = false;
  for (const raw of text.replaceAll('**', '').split(/\s+/).filter(Boolean)) {
    const starts = raw.startsWith('*');
    const ends = raw.replace(/[.,;:!?»]+$/, '').endsWith('*');
    if (starts) inside = true;
    if (inside) under.add(out.length);
    out.push(raw.replaceAll('*', ''));
    if (ends) inside = false;
  }
  return [out.join(' '), under];
}

/** A Letter in Letter Markdown, as the blocks a Hand writes (letter.py). */
export function blocks(markdown: string): Block[] {
  const paras = markdown.trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const out: Block[] = [];
  let signed = false;
  paras.forEach((p, i) => {
    const [text, underline] = wordsWithEmphasis(p.split(/\s+/).join(' '));
    const block = (align: Block['align'], indent: boolean, gapBefore: number): Block => ({ text, align, indent, gapBefore, underline });
    if (i === 0 && DATE.test(text)) out.push(block('right', false, 0));
    else if (i <= 1 && text.endsWith(',') && text.length < 40) out.push(block('left', false, out.length ? 1.2 : 0));
    else if (!signed && i > 1 && text.split(' ').length <= 2 && (!/[.?!,]$/.test(text) || INITIALS.test(text))) {
      out.push(block('signature', false, 0.9));
      signed = true;
    } else if (/^P\.?\s?P?\.?\s?S\./.test(text)) out.push(block('left', false, signed ? 1.6 : 0.4));
    else out.push(block('left', true, 0.25));
  });
  return out;
}

export interface SetLine {
  words: Ink[];
  y: number;
  x: number;
  underline: Array<[number, number]>;
}

function inkWidth(p: Ink): number {
  if (!p.length) return 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const q of p) {
    if (q[0] < lo) lo = q[0];
    if (q[0] > hi) hi = q[0];
  }
  return hi - lo;
}

/** A small seeded random source (mulberry32), for the lines' irregularities. */
function random(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    uniform: (lo: number, hi: number) => lo + (hi - lo) * next(),
    normal: (mu: number, sigma: number) => mu + sigma * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
  };
}

/**
 * Sets the written blocks on one sheet, line by line, the way page.py fills a
 * line (greedy, as a hand does). `inks[i]` are block i's words written so far:
 * a block still being written sets what it has.
 */
export function setSheet(bs: Block[], inks: Ink[][], style: SheetStyle): SetLine[] {
  const rng = random(style.seed);
  const [W] = PAPER[style.paper];
  const [top, right, , left] = style.margin;
  const k = style.x_height / X_HEIGHT;
  const out: SetLine[] = [];
  let y = top + style.line * 0.6;
  const avail = W - left - right;
  bs.forEach((b, bi) => {
    const words = inks[bi] ?? [];
    if (!words.length) return;
    const widths = words.map((p) => inkWidth(p) * k);
    const lines: Array<[number[], number]> = [];
    let cur: number[] = [];
    let curW = 0;
    let first = true;
    widths.forEach((w, i) => {
      let start = first && b.indent ? style.indent : 0;
      let add = w + (cur.length ? style.space * k : 0);
      if (cur.length && start + curW + add > avail) {
        lines.push([cur, start]);
        [cur, curW, first] = [[], 0, false];
        start = 0;
        add = w;
      }
      cur.push(i);
      curW += add;
    });
    if (cur.length) lines.push([cur, first && b.indent ? style.indent : 0]);
    lines.forEach(([idx, start], n) => {
      if (out.length) y += (1 + (n === 0 ? b.gapBefore : 0)) * style.line;
      const lineW = idx.reduce((s, i) => s + widths[i], 0) + style.space * k * (idx.length - 1);
      const x = b.align === 'right' ? W - right - lineW - rng.uniform(0, 3)
        : b.align === 'signature' ? W - right - lineW - avail * 0.12 + rng.uniform(-2, 2)
          : left + start + rng.normal(0, 0.6);
      const placed: Ink[] = [];
      const under: Array<[number, number]> = [];
      let cx = 0;
      for (const i of idx) {
        const p = words[i];
        if (!p.length) continue;
        let lo = Infinity;
        for (const q of p) lo = Math.min(lo, q[0]);
        placed.push(p.map(([px, py, d]) => [(px - lo) * k + cx, py * k, d]));
        if (b.underline.has(i)) under.push([cx, cx + widths[i]]);
        cx += widths[i] + style.space * k;
      }
      out.push({ words: placed, y, x, underline: under });
    });
  });
  return out;
}

/** How far the ink of the set lines reaches, in mm: its right edge and its lowest baseline. */
export function inkExtent(lines: SetLine[]): { right: number; bottom: number } {
  let right = 0;
  let bottom = 0;
  for (const ln of lines) {
    for (const w of ln.words) for (const q of w) right = Math.max(right, ln.x + q[0]);
    bottom = Math.max(bottom, ln.y);
  }
  return { right, bottom };
}

/** The set lines as an SVG sheet in mm, ink in `ink`; `height` and `width` crop the sheet (mm). */
export function sheetSvg(lines: SetLine[], style: SheetStyle, ink = style.ink, height?: number, width?: number): string {
  const [paperW, H] = PAPER[style.paper];
  const W = width ?? paperW;
  const h = height ?? H;
  const rng = random(style.seed + 101);
  const paths: string[] = [];
  for (const ln of lines) {
    const angle = (rng.normal(0, style.tilt / 2) * Math.PI) / 180;
    let span = 1;
    for (const w of ln.words) for (const q of w) span = Math.max(span, q[0]);
    const phase = rng.uniform(0, 2 * Math.PI);
    const amp = rng.uniform(0, style.drift);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const at = (px: number, py: number): string => {
      const x = px - style.slant * py;
      const y = py + amp * Math.sin(phase + (2.2 * x) / Math.max(span, 1));
      return `${(ln.x + c * x - s * y).toFixed(2)} ${(ln.y + s * x + c * y).toFixed(2)}`;
    };
    for (const w of ln.words) {
      for (const [a, b] of strokes(w)) {
        const pts = w.slice(a, b).map((q) => at(q[0], q[1]));
        if (b - a === 1) pts.push(at(w[a][0] + 0.05, w[a][1] + 0.05));
        paths.push(`M${pts.join(' L')}`);
      }
    }
    for (const [a, b] of ln.underline) {
      const end = rng.uniform(-0.4, 0.4);
      const pts = Array.from({ length: 8 }, (_, i) => at(a - 0.5 + ((b - a + 1) * i) / 7, style.x_height * 0.55 + (end * i) / 7));
      paths.push(`M${pts.join(' L')}`);
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}mm" height="${h}mm">` +
    `<g fill="none" stroke="${ink}" stroke-width="${style.width}" stroke-linecap="round" stroke-linejoin="round" opacity="0.93">` +
    paths.map((d) => `<path d="${d}"/>`).join('') +
    '</g></svg>'
  );
}
