import { createHash } from 'node:crypto';

// Which of a Game's Letters get a handwritten print, and where it is stored.
// Pure: scripts/prints.ts reads the database, runs the Python pen and uploads.

/** One entry of hands.json, as the prints command reads it. */
export interface HandSpec {
  /** Characters who write in this Hand: "<story slug>/<character slug>". */
  characters?: string[];
  [key: string]: unknown;
}

export interface LetterRow {
  id: string;
  role: 'ai' | 'user';
  kind: 'letter' | 'dispatch' | 'epilogue';
  character_slug: string | null;
  letter_number: number;
  content: string;
}

export interface PrintRow {
  interaction_id: string;
  fingerprint: string;
  pdf_path: string;
  svg_paths: string[];
}

export interface PrintJob {
  letter: LetterRow;
  hand: string;
  fingerprint: string;
  /** Already printed with this text and this Hand. */
  upToDate: boolean;
  previous: PrintRow | null;
}

/** "<story slug>/<character slug>" → the Hand they write in. */
export function handsByCharacter(hands: Record<string, HandSpec>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, spec] of Object.entries(hands)) {
    for (const who of spec.characters ?? []) {
      const taken = out.get(who);
      if (taken) throw new Error(`hands.json: ${who} writes in both "${taken}" and "${name}"`);
      out.set(who, name);
    }
  }
  return out;
}

/** The Stories and Character slugs that have a Hand: what the print worker watches. */
export function handed(hands: Record<string, HandSpec>): { stories: string[]; characters: string[] } {
  const who = [...handsByCharacter(hands).keys()].map((k) => k.split('/'));
  return { stories: [...new Set(who.map(([s]) => s))], characters: [...new Set(who.map(([, c]) => c))] };
}

/**
 * Changes when the Letter, the Hand (writer, retakes, style, colours) or the
 * code that writes, reads and lays out a page changes: then the print is
 * redone. Retakes picked by reading (hand_retakes) are left out on purpose: a
 * word fixed for a later Letter does not reprint the ones already sent.
 */
export function fingerprint(content: string, hand: HandSpec, renderer: string[]): string {
  const h = createHash('sha1');
  for (const part of [content, JSON.stringify(hand), ...renderer]) h.update(part).update('\0');
  return h.digest('hex');
}

/**
 * The Letters a Character with a Hand wrote: Letters and epilogues, never
 * Dispatches (clippings are print, not handwriting) nor the Player's own.
 */
export function printJobs(input: {
  storySlug: string;
  letters: LetterRow[];
  prints: PrintRow[];
  hands: Record<string, HandSpec>;
  renderer: string[];
  /** Only these letter numbers; empty = every printable Letter. */
  only?: number[];
}): PrintJob[] {
  const byCharacter = handsByCharacter(input.hands);
  const printed = new Map(input.prints.map((p) => [p.interaction_id, p]));
  const only = new Set(input.only ?? []);
  const jobs: PrintJob[] = [];
  for (const letter of input.letters) {
    if (letter.role !== 'ai' || letter.kind === 'dispatch' || !letter.character_slug) continue;
    if (only.size && !only.has(letter.letter_number)) continue;
    const hand = byCharacter.get(`${input.storySlug}/${letter.character_slug}`);
    if (!hand) continue;
    const fp = fingerprint(letter.content, input.hands[hand], input.renderer);
    const previous = printed.get(letter.id) ?? null;
    jobs.push({ letter, hand, fingerprint: fp, upToDate: previous?.fingerprint === fp, previous });
  }
  return jobs;
}

/**
 * Where a print lives in the letter-prints bucket. The fingerprint is in the
 * path, so a reprint never serves a cached copy of the old one.
 */
export function storagePaths(gameId: string, letterId: string, fp: string, sheets: number) {
  const dir = `${gameId}/${letterId}/${fp.slice(0, 12)}`;
  return {
    pdf: `${dir}/lettera.pdf`,
    svgs: Array.from({ length: sheets }, (_, i) => `${dir}/foglio-${i + 1}.svg`),
  };
}
