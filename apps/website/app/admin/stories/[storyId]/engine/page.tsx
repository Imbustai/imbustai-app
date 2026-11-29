import { notFound } from 'next/navigation';
import type { VossStory } from '@imbustai/engine-voss';
import { createAdminClient } from '@/lib/supabase/admin';
import { handsOfStory, type StoryHandRow } from '@/lib/story-hands';
import { letterExcerpt } from '@/lib/letter-excerpt';
import { VossEngineEditor, type CharacterHand } from '@/components/admin/engines/voss-engine-editor';
import { NoEngineEditor } from '@/components/admin/engines/no-engine-editor';
import type { StoryRow } from '@/lib/types/db';

export const dynamic = 'force-dynamic';

/** The Characters whose Hand the Voss editor shows, for now. */
const VOSS_HANDS = ['voss', 'adelaide'];

export default async function EngineEditorPage({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  const admin = createAdminClient();
  const { data: story } = await admin.from('stories').select('*').eq('id', storyId).single();
  if (!story) notFound();
  const row = story as StoryRow;
  if (row.engine !== 'engine-voss') return <NoEngineEditor story={row} />;

  const [{ data: doc }, { data: chosen }] = await Promise.all([
    admin.from('story_engine_data').select('data').eq('story_id', storyId).maybeSingle(),
    admin.from('story_hands').select('*').eq('story_id', storyId),
  ]);
  const people = ((doc?.data as VossStory | undefined)?.correspondents ?? []).filter((c) => c.kind === 'person');
  const rows = (chosen ?? []) as StoryHandRow[];

  const characters: CharacterHand[] = handsOfStory(row.slug)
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

  return <VossEngineEditor story={row} characters={characters} />;
}
