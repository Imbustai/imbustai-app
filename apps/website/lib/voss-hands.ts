import type { SupabaseClient } from '@supabase/supabase-js';
import type { VossStory } from '@imbustai/engine-voss';
import type { CharacterHand } from '@/components/admin/engines/voss-engine-fields';
import { letterExcerpt } from '@/lib/letter-excerpt';
import { handsOfStory } from '@/lib/story-hands';
import type { StoryHandRow, StoryRow } from '@/lib/types/db';

/** The Characters whose hand and pen the Voss Story page edits, for now. */
export const VOSS_HANDS = ['voss', 'adelaide'];

/**
 * Voss's and Adelaide's hands as the Story page shows them: name and role
 * from the Story document, the Hand's own writer and ink, the Story's choice
 * (story_hands) over them, and the opening of an example Letter to preview.
 */
export async function loadVossHands(admin: SupabaseClient, story: StoryRow): Promise<CharacterHand[]> {
  const [{ data: doc }, { data: chosen }] = await Promise.all([
    admin.from('story_engine_data').select('data').eq('story_id', story.id).maybeSingle(),
    admin.from('story_hands').select('*').eq('story_id', story.id),
  ]);
  const people = ((doc?.data as VossStory | undefined)?.correspondents ?? []).filter((c) => c.kind === 'person');
  const rows = (chosen ?? []) as StoryHandRow[];
  return handsOfStory(story.slug)
    .filter((h) => VOSS_HANDS.includes(h.character_slug))
    .sort((a, b) => VOSS_HANDS.indexOf(a.character_slug) - VOSS_HANDS.indexOf(b.character_slug))
    .map((h) => {
      const person = people.find((p) => p.slug === h.character_slug);
      const saved = rows.find((r) => r.character_slug === h.character_slug);
      const sample = letterExcerpt(person?.examples[0]?.text ?? '');
      return {
        slug: h.character_slug,
        name: person?.name ?? h.character_slug,
        role: person?.role ?? '',
        defaultWriter: h.writer,
        defaultInk: h.ink,
        writer: saved?.writer ?? h.writer,
        ink: saved?.ink ?? h.ink,
        style: h.style,
        sample: sample.text,
        salutation: sample.salutation,
      };
    });
}
