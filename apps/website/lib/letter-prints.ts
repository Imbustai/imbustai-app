import type { InteractionRow, LetterPrintRow } from '@/lib/types/db';

// Downloads of a Letter written by hand (@imbustai/letters). The files sit in
// a private bucket; the print route checks who asks and signs a short URL.

export const LETTER_PRINTS_BUCKET = 'letter-prints';

/** pdf: every sheet, ink alone, for the Player and the admin. svg: one sheet, line by line, for the admin. */
export type PrintFormat = 'pdf' | 'svg';

export function printHref(gameId: string, letterId: string, format: PrintFormat = 'pdf', sheet = 1): string {
  const base = `/api/game/${gameId}/letters/${letterId}/print`;
  return format === 'pdf' ? base : `${base}?format=svg&sheet=${sheet}`;
}

/** The stored file for a download, or null when that sheet does not exist. */
export function printPath(print: Pick<LetterPrintRow, 'pdf_path' | 'svg_paths'>, format: PrintFormat, sheet = 1): string | null {
  if (format === 'pdf') return print.pdf_path;
  if (!Number.isInteger(sheet) || sheet < 1) return null;
  return print.svg_paths[sheet - 1] ?? null;
}

/** «voss-1987-11-18-lettera-29.pdf», «…-foglio-2.svg»: the sender, the in-fiction date, the Letter. */
export function printFileName(
  letter: Pick<InteractionRow, 'character_slug' | 'story_date' | 'letter_number'>,
  format: PrintFormat,
  sheet = 1,
): string {
  const stem = [letter.character_slug ?? 'lettera', letter.story_date, `lettera-${letter.letter_number}`]
    .filter(Boolean)
    .join('-')
    .replace(/[^a-z0-9-]/gi, '-');
  return format === 'pdf' ? `${stem}.pdf` : `${stem}-foglio-${sheet}.svg`;
}
