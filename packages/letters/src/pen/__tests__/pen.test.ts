import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blocks, bare, inkExtent, Pen, setSheet, sheetStyle, sheetSvg, writeWords } from '..';
import penPython from './fixtures/pen-python.json';
import blocksPython from './fixtures/blocks-python.json';

// The model weights are downloaded by `pnpm --filter @imbustai/letters setup`;
// without them (CI) the comparison with pen.py is skipped.
const MODEL = resolve(__dirname, '../../../.cache/hand.npz');

describe('the TypeScript pen against pen.py and hand.py', () => {
  it.skipIf(!existsSync(MODEL))('writes the same ink, marks included', async () => {
    const bytes = readFileSync(MODEL);
    const pen = await Pen.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const words = writeWords(pen, penPython.text, penPython.writer);
    expect(words.map((w) => w.length)).toEqual(penPython.words.map((w) => w.length));
    const worst = Math.max(...words.flatMap((w, i) => w.flatMap((p, j) => p.map((v, k) => Math.abs(v - penPython.words[i][j][k])))));
    expect(worst).toBeLessThan(1e-9);
  }, 60_000);
});

describe('bare', () => {
  it('leaves the model the bare word and draws the rest', () => {
    expect(bare('città.»')).toEqual(['citta', [{ index: 4, kind: '̀' }, { index: 5, kind: '.' }, { index: 5, kind: '»' }]]);
    expect(bare('«vieni')).toEqual(['vieni', [{ index: 0, kind: '«' }]]);
  });
});

describe('blocks', () => {
  it('reads a Letter the way letter.py does', () => {
    const got = blocks(blocksPython.markdown).map((b) => ({
      text: b.text, align: b.align, indent: b.indent, gap: b.gapBefore, underline: [...b.underline],
    }));
    expect(got).toEqual(blocksPython.blocks);
  });
});

describe('the sheet', () => {
  const style = sheetStyle({ x_height: 2.5, ink: '#1d2b5e' });
  const word = [[0, 0, 1], [0.1, -0.1, 1], [0.2, 0, 1]];

  it('sets a block on the page and crops the sheet to it', () => {
    const lines = setSheet([{ text: 'a b', align: 'left', indent: false, gapBefore: 0, underline: new Set() }], [[word, word]], style);
    expect(lines).toHaveLength(1);
    const { right, bottom } = inkExtent(lines);
    const svg = sheetSvg(lines, style, '#5b3a29', bottom + 5, right + 3);
    expect(svg).toContain('stroke="#5b3a29"');
    expect(svg).toContain(`viewBox="0 0 ${right + 3} ${bottom + 5}"`);
  });

  it('sets nothing for a block not written yet', () => {
    expect(setSheet(blocks('Caro Giacomo,\n\nciao.'), [], style)).toEqual([]);
  });
});
