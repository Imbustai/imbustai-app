import { z } from 'zod';
import handsFile from '@imbustai/letters/hands.json';
import type { SheetStyle } from '@imbustai/letters/pen';
export type { StoryHandRow } from '@/lib/types/db';

// Which Characters of a Story write by hand (packages/letters/hands.json) and
// with which writer and pen colour: the Hand's own, or the Story's choice
// from story_hands, set on the Story's page in the admin.

interface HandSpec {
  characters?: string[];
  writer: string;
  style?: Partial<SheetStyle>;
}

const HANDS = handsFile as unknown as Record<string, HandSpec>;
const FALLBACK_INK = '#1c2a5c';

/** A Character that writes by hand, with the Hand's own writer and ink. */
export interface HandDefault {
  /** The Hand's name in hands.json. */
  hand: string;
  character_slug: string;
  writer: string;
  ink: string;
  style: Partial<SheetStyle>;
}

export function handsOfStory(storySlug: string): HandDefault[] {
  return Object.entries(HANDS).flatMap(([hand, spec]) =>
    (spec.characters ?? [])
      .filter((who) => who.startsWith(`${storySlug}/`))
      .map((who) => ({
        hand,
        character_slug: who.slice(storySlug.length + 1),
        writer: spec.writer,
        ink: spec.style?.ink ?? FALLBACK_INK,
        style: spec.style ?? {},
      })),
  );
}

export const WRITER = /^[a-z0-9]{5}$/;
export const INK = /^#[0-9a-f]{6}$/;

export const storyHandsBodySchema = z.object({
  hands: z
    .array(
      z.object({
        character_slug: z.string().min(1),
        writer: z.string().regex(WRITER),
        ink: z.string().toLowerCase().pipe(z.string().regex(INK)),
      }),
    )
    .min(1)
    .max(20),
});
