// PenGPT in TypeScript: the inference of vendor/pengpt/pen.py (Sam Greydanus,
// Apache-2.0), greedy only, so a page can show a Hand writing without Python.
// It reads the same hand.npz and follows pen.py step by step; the prints are
// still made by pen.py, so where float rounding makes the two disagree, the
// print wins and this is a preview.

import { readNpz, type Npy } from './npz';

/** One word's ink: x, y and pen-down (1) or pen-up (0) for each point, in model units. */
export type Ink = number[][];

const DIRECTIONS: Array<[number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DOWN = 8;
const UP = 9;
const N_BASE = 10;
const EPS = 1.1920928955078125e-7; // float32 eps, as pen.py

interface Matrix {
  rows: number;
  cols: number;
  /** int8 weights as packed in hand.npz (pen.py multiplies them out to float32; here they stay small). */
  q: Int8Array;
  scale: Float32Array;
}

interface Layer {
  q: Matrix;
  kv: Matrix;
  proj: Matrix;
  qNorm: Float32Array;
  kNorm: Float32Array;
  cq: Matrix;
  ckv: Matrix;
  cproj: Matrix;
  cqNorm: Float32Array;
  ckNorm: Float32Array;
  fc: Matrix;
  fcOut: Matrix;
}

interface Meta {
  n_layer: number;
  n_head: number;
  bands: number;
  block_size: number;
  grid: number;
  max_text_length: number;
  text_end: boolean;
  max_seq_length: number;
  hint: number;
  vector: number;
  pen_rotary: boolean;
}

function matrix(z: Record<string, Npy>, name: string): Matrix {
  const a = z[name];
  if (!a) throw new Error(`hand.npz: missing ${name}`);
  const [rows, cols] = a.shape;
  const scale = z[`${name}.scale`]?.data as Float32Array | undefined;
  if (!(a.data instanceof Int8Array) || !scale) throw new Error(`hand.npz: ${name} is not int8 with a scale`);
  return { rows, cols, q: a.data, scale };
}

/** Row r of M, as pen.py sees it: int8 times the row's scale, in float32. */
function row(m: Matrix, r: number): Float64Array {
  const out = new Float64Array(m.cols);
  const s = m.scale[r];
  for (let c = 0; c < m.cols; c++) out[c] = Math.fround(m.q[r * m.cols + c] * s);
  return out;
}

function vector(z: Record<string, Npy>, name: string): Float32Array {
  const a = z[name];
  if (!a) throw new Error(`hand.npz: missing ${name}`);
  return Float32Array.from(a.data as ArrayLike<number>);
}

/** out = M · x, for x a slice of `x` starting at `at`: int8 sums, scaled per row. */
function matvec(m: Matrix, x: Float64Array, at = 0): Float64Array {
  const { q, cols, rows, scale } = m;
  const out = new Float64Array(rows);
  for (let r = 0, o = 0; r < rows; r++, o += cols) {
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    let c = 0;
    for (; c + 3 < cols; c += 4) {
      s0 += q[o + c] * x[at + c];
      s1 += q[o + c + 1] * x[at + c + 1];
      s2 += q[o + c + 2] * x[at + c + 2];
      s3 += q[o + c + 3] * x[at + c + 3];
    }
    for (; c < cols; c++) s0 += q[o + c] * x[at + c];
    out[r] = (s0 + s1 + s2 + s3) * scale[r];
  }
  return out;
}

/** x scaled to unit root mean square, over `n` values from `at`, in place into a new array. */
function rms(x: ArrayLike<number>, at = 0, n = x.length - at, gain?: ArrayLike<number>): Float64Array {
  let ss = 0;
  for (let i = 0; i < n; i++) ss += x[at + i] * x[at + i];
  const k = 1 / Math.sqrt(ss / n + EPS);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = x[at + i] * k * (gain ? gain[i] : 1);
  return out;
}

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export class Pen {
  readonly writers: string[];
  private meta: Meta;
  private emb: { tok: Matrix; ctx: Matrix; ctxPos: Matrix; head: Matrix; writer: Matrix; penPos: Matrix };
  private resid: Float32Array;
  private x0Scale: Float32Array;
  private layers: Layer[];
  private paths: Array<Array<[number, number]>>;
  private deltas: Array<[number, number]>;
  private C: number;
  private hd: number;
  private PAD: number;
  private END: number;
  private WORD: number;
  private BOS: number;
  private freq: Float64Array;

  private constructor(z: Record<string, Npy>) {
    this.meta = JSON.parse((z.meta.data as string[])[0]) as Meta;
    if (this.meta.vector || this.meta.hint || this.meta.pen_rotary) throw new Error('hand.npz: this model needs features the preview pen does not have');
    this.writers = z.writers.data as string[];
    this.emb = {
      tok: matrix(z, 'tok_emb.weight'),
      ctx: matrix(z, 'ctx_emb.weight'),
      ctxPos: matrix(z, 'ctx_pos_emb.weight'),
      head: matrix(z, 'head.weight'),
      writer: matrix(z, 'writer_emb.weight'),
      penPos: matrix(z, 'pen_pos_proj.weight'),
    };
    this.resid = vector(z, 'resid_scale');
    this.x0Scale = vector(z, 'x0_scale');
    this.layers = Array.from({ length: this.meta.n_layer }, (_, i) => {
      const m = (k: string) => matrix(z, `blocks.${i}.${k}.weight`);
      const v = (k: string) => vector(z, `blocks.${i}.${k}.weight`);
      return {
        q: m('attn.q'), kv: m('attn.kv'), proj: m('attn.proj'), qNorm: v('attn.q_norm'), kNorm: v('attn.k_norm'),
        cq: m('cross_attn.q'), ckv: m('cross_attn.kv'), cproj: m('cross_attn.proj'), cqNorm: v('cross_attn.q_norm'), ckNorm: v('cross_attn.k_norm'),
        fc: m('fc'), fcOut: m('fc_out'),
      };
    });
    this.C = this.emb.tok.cols;
    this.hd = this.C / this.meta.n_head;
    const merges = z.merges.data as Int16Array;
    const n = N_BASE + merges.length / 3;
    [this.PAD, this.END, this.WORD, this.BOS] = [n, n + 1, n + 2, n + 3];
    const raw: Array<Array<[number, number]>> = Array.from({ length: n + 4 }, (_, i) => (i < 8 ? [DIRECTIONS[i]] : []));
    for (let k = 0; k < merges.length; k += 3) raw[merges[k + 2]] = [...raw[merges[k]], ...raw[merges[k + 1]]];
    this.deltas = raw.map((p) => p.reduce<[number, number]>((s, d) => [s[0] + d[0], s[1] + d[1]], [0, 0]));
    this.paths = raw.map((p) => {
      let x = 0;
      let y = 0;
      return p.map(([dx, dy]) => [(x += dx), (y += dy)] as [number, number]);
    });
    this.freq = Float64Array.from({ length: this.meta.bands }, (_, b) => Math.fround(Math.PI / 2 ** (b + 1)));
  }

  static async load(npz: ArrayBuffer): Promise<Pen> {
    return new Pen(await readNpz(npz));
  }

  get grid(): number {
    return this.meta.grid;
  }

  /** The model's tokens after `prefix`, greedily, and whether it ended the text. */
  private raw(text: string, writer: string, prefix: number[][]): { seq: number[]; done: boolean } {
    const { C, hd } = this;
    const H = this.meta.n_head;
    const w = this.writers.indexOf(writer);
    if (w < 0) throw new Error(`unknown writer ${writer}`);
    const v = row(this.emb.writer, w);

    // The text, as the cross-attention reads it: the writer, then each byte at its position.
    const bytes = [...utf8(text)].map((b) => b + 1).slice(0, this.meta.max_text_length);
    if (this.meta.text_end) bytes.push(257);
    const rowsC: Float64Array[] = [rms(v)];
    bytes.forEach((id, pos) => {
      const [a, b] = [row(this.emb.ctx, id), row(this.emb.ctxPos, pos)];
      for (let i = 0; i < C; i++) a[i] += b[i];
      rowsC.push(rms(a));
    });
    const cross = this.layers.map((L) => {
      const K: Float64Array[][] = Array.from({ length: H }, () => []);
      const V: Float64Array[][] = Array.from({ length: H }, () => []);
      for (const c of rowsC) {
        const kv = matvec(L.ckv, c);
        for (let h = 0; h < H; h++) {
          K[h].push(rms(kv, h * hd, hd, L.ckNorm));
          V[h].push(kv.slice(C + h * hd, C + (h + 1) * hd));
        }
      }
      return { K, V };
    });

    const seq = [this.BOS, ...prefix.flatMap((word) => [...word, this.WORD, this.WORD])];
    const steps = Math.min(this.meta.max_seq_length, this.meta.block_size);
    const K: Float64Array[][][] = this.layers.map(() => Array.from({ length: H }, () => []));
    const V: Float64Array[][][] = this.layers.map(() => Array.from({ length: H }, () => []));
    const pen = [0, 0];
    const half = hd / 2;
    const scale = hd ** -0.5;

    const scores = new Float64Array(steps + 64);
    const attend = (q: Float64Array, keys: Float64Array[], values: Float64Array[], out: Float64Array, at: number) => {
      const n = keys.length;
      let top = -Infinity;
      for (let i = 0; i < n; i++) {
        const k = keys[i];
        let s = 0;
        for (let j = 0; j < hd; j++) s += k[j] * q[j];
        scores[i] = s * scale;
        if (scores[i] > top) top = scores[i];
      }
      let sum = 0;
      for (let i = 0; i < n; i++) sum += scores[i] = Math.exp(scores[i] - top);
      for (let i = 0; i < n; i++) {
        const p = scores[i] / sum;
        const val = values[i];
        for (let j = 0; j < hd; j++) out[at + j] += p * val[j];
      }
    };

    let done = false;
    for (let t = 0; t < steps - 1; t++) {
      const d = this.deltas[seq[t]];
      pen[0] += d[0];
      pen[1] += d[1];
      const angles = new Float64Array(4 * this.meta.bands);
      for (let k = 0; k < 2; k++) {
        for (let b = 0; b < this.meta.bands; b++) {
          const a = Math.fround(pen[k] * this.freq[b]);
          angles[k * 2 * this.meta.bands + b] = Math.sin(a);
          angles[k * 2 * this.meta.bands + this.meta.bands + b] = Math.cos(a);
        }
      }
      const pp = matvec(this.emb.penPos, angles);
      const e = row(this.emb.tok, seq[t]);
      for (let i = 0; i < C; i++) e[i] += pp[i];
      const x0 = rms(e);
      const cos = new Float64Array(half);
      const sin = new Float64Array(half);
      for (let j = 0; j < half; j++) {
        const a = Math.fround(t * 10_000 ** -((2 * j) / hd));
        cos[j] = Math.fround(Math.cos(a));
        sin[j] = Math.fround(Math.sin(a));
      }
      const x = Float64Array.from(x0);
      this.layers.forEach((L, i) => {
        for (let j = 0; j < C; j++) x[j] = this.resid[i] * x[j] + this.x0Scale[i] * x0[j];
        const a = rms(x);
        const kv = matvec(L.kv, a);
        const qa = matvec(L.q, a);
        const att = new Float64Array(C);
        for (let h = 0; h < H; h++) {
          const q = rms(qa, h * hd, hd, L.qNorm);
          const k = rms(kv, h * hd, hd, L.kNorm);
          const rq = new Float64Array(hd);
          const rk = new Float64Array(hd);
          for (let j = 0; j < half; j++) {
            rq[j] = q[j] * cos[j] + q[j + half] * sin[j];
            rq[j + half] = q[j + half] * cos[j] - q[j] * sin[j];
            rk[j] = k[j] * cos[j] + k[j + half] * sin[j];
            rk[j + half] = k[j + half] * cos[j] - k[j] * sin[j];
          }
          K[i][h].push(rk);
          V[i][h].push(kv.slice(C + h * hd, C + (h + 1) * hd));
          attend(rq, K[i][h], V[i][h], att, h * hd);
        }
        const proj = matvec(L.proj, att);
        for (let j = 0; j < C; j++) x[j] += proj[j];

        const cqa = matvec(L.cq, rms(x));
        const catt = new Float64Array(C);
        for (let h = 0; h < H; h++) attend(rms(cqa, h * hd, hd, L.cqNorm), cross[i].K[h], cross[i].V[h], catt, h * hd);
        const cproj = matvec(L.cproj, catt);
        for (let j = 0; j < C; j++) x[j] += cproj[j];

        const hidden = matvec(L.fc, rms(x));
        for (let j = 0; j < hidden.length; j++) hidden[j] = Math.max(hidden[j], 0) ** 2;
        const out = matvec(L.fcOut, hidden);
        for (let j = 0; j < C; j++) x[j] += out[j];
      });
      if (t < seq.length - 1) continue;
      const logits = matvec(this.emb.head, rms(x));
      let best = 0;
      for (let k = 1; k < logits.length; k++) if (logits[k] > logits[best]) best = k;
      seq.push(best);
      if (best === this.END) {
        done = true;
        break;
      }
    }
    const skip = 1 + prefix.reduce((s, word) => s + word.length + 2, 0);
    return { seq: seq.slice(skip), done };
  }

  /** The tokens of each whole word the model wrote for `text`. */
  tokens(text: string, writer: string, prefix: number[][] = []): number[][] {
    const { seq, done } = this.raw(text, writer, prefix);
    const body = done ? seq.slice(0, -1) : seq;
    const words: number[][] = [[]];
    for (const t of body) {
      if (t === this.WORD) words.push([]);
      else words[words.length - 1].push(t);
    }
    const whole = words.filter((u) => u.length);
    return done ? whole : whole.slice(0, -1);
  }

  /**
   * One Ink per word of `text`, written two words at a time with the word
   * before as context (pen.py `write`, greedy). `onChunk` sees the words
   * written so far after each pair, for a preview that fills in as it goes.
   */
  write(text: string, writer: string, onChunk?: (words: Ink[]) => void): Ink[] {
    const texts = text.split(/\s+/).filter(Boolean);
    const words: Ink[] = [];
    let prior: string[] = [];
    let priorTokens: number[][] = [];
    for (let i = 0; i < texts.length; i += 2) {
      const chunk = texts.slice(i, i + 2);
      if (utf8([...prior, ...chunk].join(' ')).length > this.meta.max_text_length) {
        prior = [];
        priorTokens = [];
      }
      const tokens = this.tokens([...prior, ...chunk].join(' '), writer, priorTokens);
      for (const word of chunk.slice(tokens.length)) tokens.push(this.tokens(word, writer)[0] ?? []);
      const mine = tokens.slice(0, chunk.length);
      words.push(...mine.map((t) => this.decode(t)));
      onChunk?.(words);
      [prior, priorTokens] = mine.every((t) => t.length) ? [chunk.slice(-1), mine.slice(-1)] : [[], []];
    }
    return words;
  }

  decode(tokens: number[]): Ink {
    const points: Ink = [];
    let xy: [number, number] = [0, 0];
    let down = false;
    for (const t of tokens) {
      if (t === DOWN) {
        down = true;
        points.push([xy[0], xy[1], 1]);
      } else if (t === UP) {
        if (down) points.push([xy[0], xy[1], 0]);
        down = false;
      } else if (this.paths[t]?.length) {
        if (down) for (const [px, py] of this.paths[t]) points.push([xy[0] + px, xy[1] + py, 1]);
        const last = this.paths[t][this.paths[t].length - 1];
        xy = [xy[0] + last[0], xy[1] + last[1]];
      }
    }
    const g = this.meta.grid;
    const out = points.map(([x, y, d]) => [x * g, y * g, d]);
    for (const [a, b] of strokes(out)) {
      if (b - a < 3) continue;
      const orig = out.slice(a, b).map((p) => [p[0], p[1]]);
      for (let i = 1; i < b - a - 1; i++) {
        out[a + i][0] = (orig[i - 1][0] + orig[i][0] + orig[i + 1][0]) / 3;
        out[a + i][1] = (orig[i - 1][1] + orig[i][1] + orig[i + 1][1]) / 3;
      }
    }
    return curves(out, g);
  }
}

/** [start, end) of each pen-down run. */
export function strokes(points: Ink): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let start = -1;
  points.forEach((p, i) => {
    if (p[2] === 1 && start < 0) start = i;
    if (p[2] !== 1 && start >= 0) {
      out.push([start, i]);
      start = -1;
    }
  });
  if (start >= 0) out.push([start, points.length]);
  return out;
}

type XY = [number, number];

function corners(s: XY[], tol: number): number[] {
  const keep = new Set([0, s.length - 1]);
  const todo: Array<[number, number]> = [[0, s.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop()!;
    if (j - i < 2) continue;
    const d = [s[j][0] - s[i][0], s[j][1] - s[i][1]];
    const L2 = d[0] * d[0] + d[1] * d[1];
    let k = -1;
    let far = -1;
    for (let m = i + 1; m < j; m++) {
      const p = [s[m][0] - s[i][0], s[m][1] - s[i][1]];
      const t = L2 ? Math.min(1, Math.max(0, (p[0] * d[0] + p[1] * d[1]) / L2)) : 0;
      const ex = p[0] - t * d[0];
      const ey = p[1] - t * d[1];
      const f = Math.sqrt(ex * ex + ey * ey);
      if (f > far) [far, k] = [f, m];
    }
    if (far > tol) {
      keep.add(k);
      todo.push([i, k], [k, j]);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

function chaikin(c: XY[], closed = false, times = 4): XY[] {
  for (let n = 0; n < times; n++) {
    if (c.length < 3) break;
    const pairs: Array<[XY, XY]> = closed
      ? c.map((p, i) => [p, c[(i + 1) % c.length]])
      : c.slice(0, -1).map((p, i) => [p, c[i + 1]]);
    const cut: XY[] = pairs.flatMap(([a, b]) => [
      [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]],
      [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]],
    ]);
    if (!closed) {
      cut[0] = c[0];
      cut[cut.length - 1] = c[c.length - 1];
    }
    c = cut;
  }
  return closed ? [...c, c[0]] : c;
}

function lengths(c: XY[]): number[] {
  const out = [0];
  for (let i = 1; i < c.length; i++) out.push(out[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  return out;
}

function resample(c: XY[], n: number): XY[] {
  const L = lengths(c);
  const out: XY[] = [];
  for (let k = 0; k <= n; k++) {
    const t = (L[L.length - 1] * k) / n;
    let i = 0; // searchsorted(L[1:], t), left
    while (i < L.length - 1 && L[i + 1] < t) i++;
    i = Math.min(i, c.length - 2);
    const span = L[i + 1] - L[i];
    const f = span > 0 ? Math.min(1, (t - L[i]) / span) : 0;
    out.push([c[i][0] + f * (c[i + 1][0] - c[i][0]), c[i][1] + f * (c[i + 1][1] - c[i][1])]);
  }
  return out;
}

function curve(s: XY[], grid: number): XY[] {
  const u = s.filter((p, i) => i === 0 || p[0] !== s[i - 1][0] || p[1] !== s[i - 1][1]);
  if (!grid || u.length < 3) return s;
  const c = corners(u, grid / 2).map((i) => u[i]);
  const m = c.length;
  const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
  const sharp = (a: XY, b: XY) => dot(a, b) <= -0.5 * Math.sqrt(dot(a, a) * dot(b, b));
  const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
  const cuts = [0];
  for (let i = 1; i < m - 1; i++) if (sharp(sub(c[i], c[i - 1]), sub(c[i + 1], c[i]))) cuts.push(i);
  cuts.push(m - 1);
  const gap = sub(c[m - 1], c[0]);
  const pieces =
    m > 4 && cuts.length === 2 && Math.hypot(gap[0], gap[1]) < grid && !sharp(sub(c[0], c[m - 2]), sub(c[1], c[0]))
      ? [chaikin(c.slice(0, -1), true)]
      : cuts.slice(0, -1).map((a, k) => chaikin(c.slice(a, cuts[k + 1] + 1)));
  const ends: number[] = [];
  pieces.forEach((q) => ends.push((ends[ends.length - 1] ?? 0) + lengths(q)[lengths(q).length - 1]));
  const total = ends[ends.length - 1];
  if (!total) return s;
  const marks = ends.map((e) => Math.floor((e / total) * (s.length - 1) + 0.5));
  const n = marks.map((v, i) => Math.max(v - (i ? marks[i - 1] : 0), 1));
  while (n.reduce((a, b) => a + b, 0) > s.length - 1) n[n.indexOf(Math.max(...n))] -= 1;
  return pieces.flatMap((q, i) => resample(q, n[i]).slice(i ? 1 : 0));
}

function curves(points: Ink, grid: number): Ink {
  const out = points.map((p) => [...p]);
  for (const [a, b] of strokes(out)) {
    const c = curve(out.slice(a, b).map((p) => [p[0], p[1]] as XY), grid);
    c.forEach((p, i) => {
      out[a + i][0] = p[0];
      out[a + i][1] = p[1];
    });
  }
  return out;
}
