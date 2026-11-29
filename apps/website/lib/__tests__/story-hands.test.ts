import { describe, expect, it } from 'vitest';
import { handsOfStory, storyHandsBodySchema } from '@/lib/story-hands';
import { letterExcerpt } from '@/lib/letter-excerpt';

describe('handsOfStory', () => {
  it("lists the Voss Story's Characters who write by hand, with their own writer and ink", () => {
    const hands = handsOfStory('voss-roma-1987');
    expect(hands.map((h) => [h.character_slug, h.writer, h.ink])).toEqual([
      ['voss', 'x4xl0', '#1d2b5e'],
      ['adelaide', 'rymy8', '#26241f'],
    ]);
    expect(handsOfStory('voss')).toEqual([]);
  });
});

describe('storyHandsBodySchema', () => {
  it('takes a writer id and a hex colour, lower-cased', () => {
    const ok = storyHandsBodySchema.parse({ hands: [{ character_slug: 'voss', writer: 'x4xl0', ink: '#1D2B5E' }] });
    expect(ok.hands[0].ink).toBe('#1d2b5e');
  });

  it('refuses a writer that is not a PenGPT id, or a colour that is not #rrggbb', () => {
    expect(storyHandsBodySchema.safeParse({ hands: [{ character_slug: 'voss', writer: 'x4', ink: '#1d2b5e' }] }).success).toBe(false);
    expect(storyHandsBodySchema.safeParse({ hands: [{ character_slug: 'voss', writer: 'x4xl0', ink: 'blue' }] }).success).toBe(false);
    expect(storyHandsBodySchema.safeParse({ hands: [] }).success).toBe(false);
  });
});

describe('letterExcerpt', () => {
  const letter = 'Roma, martedì 6 ottobre 1987\n\nCaro Giacomo,\n\nla tua lettera è arrivata sabato. L\'ho letta al bar, poi di nuovo a casa, e una terza volta di notte, che non è stata una buona notte. Mi fa bene sapere che hai scritto.\n\nF.';

  it('keeps the date, the salutation and the first paragraph up to a sentence end', () => {
    const { text, salutation } = letterExcerpt(letter, 30);
    expect(salutation).toBe('Caro Giacomo,');
    expect(text.split('\n\n')).toEqual([
      'Roma, martedì 6 ottobre 1987',
      'Caro Giacomo,',
      "la tua lettera è arrivata sabato. L'ho letta al bar, poi di nuovo a casa, e una terza volta di notte, che non è stata una buona notte.",
    ]);
  });

  it('has an opening of its own when the Character has no example', () => {
    expect(letterExcerpt('').salutation).toBe('Caro Giacomo,');
  });
});
