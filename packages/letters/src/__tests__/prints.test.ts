import { describe, expect, it } from 'vitest';
import { fingerprint, handed, handsByCharacter, printJobs, storagePaths, type LetterRow } from '../prints';

const hands = {
  voss: { characters: ['voss-roma-1987/voss'], writer: 'x4xl0', retakes: { mani: 6 } },
  other: { writer: 'abc' },
};

function letter(n: number, over: Partial<LetterRow> = {}): LetterRow {
  return { id: `id-${n}`, role: 'ai', kind: 'letter', character_slug: 'voss', letter_number: n, content: `Lettera ${n}`, ...over };
}

describe('handsByCharacter', () => {
  it('maps story/character to the Hand', () => {
    expect(handsByCharacter(hands).get('voss-roma-1987/voss')).toBe('voss');
  });

  it('lists the Stories and Characters the worker watches', () => {
    expect(handed({ ...hands, adelaide: { characters: ['voss-roma-1987/adelaide', 'altra/voss'] } })).toEqual({
      stories: ['voss-roma-1987', 'altra'],
      characters: ['voss', 'adelaide'],
    });
  });

  it('refuses a Character in two Hands', () => {
    expect(() => handsByCharacter({ a: { characters: ['s/x'] }, b: { characters: ['s/x'] } })).toThrow(/both/);
  });
});

describe('printJobs', () => {
  const base = { storySlug: 'voss-roma-1987', prints: [], hands, renderer: ['code'] };

  it('prints only Letters from a Character with a Hand, never Dispatches or the Player', () => {
    const jobs = printJobs({
      ...base,
      letters: [
        letter(1),
        letter(2, { role: 'user' }),
        letter(3, { character_slug: 'adelaide' }),
        letter(4, { kind: 'dispatch', character_slug: 'voss' }),
        letter(5, { kind: 'epilogue' }),
      ],
    });
    expect(jobs.map((j) => j.letter.letter_number)).toEqual([1, 5]);
    expect(jobs.every((j) => j.hand === 'voss')).toBe(true);
  });

  it('keeps a Hand to its own Story', () => {
    expect(printJobs({ ...base, storySlug: 'voss', letters: [letter(1)] })).toEqual([]);
  });

  it('narrows to the letter numbers asked for', () => {
    const jobs = printJobs({ ...base, letters: [letter(1), letter(22), letter(29)], only: [22, 29] });
    expect(jobs.map((j) => j.letter.letter_number)).toEqual([22, 29]);
  });

  it('is up to date until the text, the Hand or the code changes', () => {
    const fp = fingerprint('Lettera 1', hands.voss, ['code']);
    const prints = [{ interaction_id: 'id-1', fingerprint: fp, pdf_path: 'a', svg_paths: [] }];
    expect(printJobs({ ...base, prints, letters: [letter(1)] })[0].upToDate).toBe(true);
    expect(printJobs({ ...base, prints, letters: [letter(1, { content: 'Altro' })] })[0].upToDate).toBe(false);
    expect(printJobs({ ...base, prints, renderer: ['new code'], letters: [letter(1)] })[0].upToDate).toBe(false);
    const retaken = { ...hands, voss: { ...hands.voss, retakes: { mani: 7 } } };
    expect(printJobs({ ...base, prints, hands: retaken, letters: [letter(1)] })[0].upToDate).toBe(false);
  });
});

describe('storagePaths', () => {
  it('puts the fingerprint in the path, one SVG per sheet', () => {
    expect(storagePaths('g', 'l', 'abcdef0123456789', 2)).toEqual({
      pdf: 'g/l/abcdef012345/lettera.pdf',
      svgs: ['g/l/abcdef012345/foglio-1.svg', 'g/l/abcdef012345/foglio-2.svg'],
    });
  });
});
