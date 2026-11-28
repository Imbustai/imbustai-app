import { describe, expect, it } from 'vitest';
import { printFileName, printHref, printPath } from '@/lib/letter-prints';

const print = { pdf_path: 'g/l/fp/lettera.pdf', svg_paths: ['g/l/fp/foglio-1.svg', 'g/l/fp/foglio-2.svg'] };
const letter = { character_slug: 'voss', story_date: '1987-11-18', letter_number: 29 };

describe('letter prints', () => {
  it('links the PDF plainly and each SVG sheet by number', () => {
    expect(printHref('g', 'l')).toBe('/api/game/g/letters/l/print');
    expect(printHref('g', 'l', 'svg', 2)).toBe('/api/game/g/letters/l/print?format=svg&sheet=2');
  });

  it('finds the stored file, and nothing for a sheet that does not exist', () => {
    expect(printPath(print, 'pdf')).toBe('g/l/fp/lettera.pdf');
    expect(printPath(print, 'svg', 2)).toBe('g/l/fp/foglio-2.svg');
    expect(printPath(print, 'svg', 3)).toBeNull();
    expect(printPath(print, 'svg', 0)).toBeNull();
    expect(printPath(print, 'svg', Number.NaN)).toBeNull();
  });

  it('names the download after the sender, the date and the Letter', () => {
    expect(printFileName(letter, 'pdf')).toBe('voss-1987-11-18-lettera-29.pdf');
    expect(printFileName(letter, 'svg', 2)).toBe('voss-1987-11-18-lettera-29-foglio-2.svg');
    expect(printFileName({ ...letter, story_date: null }, 'pdf')).toBe('voss-lettera-29.pdf');
  });
});
