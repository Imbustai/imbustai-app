import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/require-admin';
import { handsOfStory, storyHandsBodySchema } from '@/lib/story-hands';

// PUT /api/admin/stories/[storyId]/hands — the writer and pen colour of the
// Story's Characters that write by hand (the Story page, engine-voss). Letters printed
// from now on use them; Letters already printed keep their ink.
export async function PUT(request: Request, { params }: { params: Promise<{ storyId: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { storyId } = await params;
  const parsed = storyHandsBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = createAdminClient();
  const { data: story } = await admin.from('stories').select('id, slug').eq('id', storyId).maybeSingle();
  if (!story) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const known = new Set(handsOfStory(story.slug).map((h) => h.character_slug));
  if (parsed.data.hands.some((h) => !known.has(h.character_slug))) {
    return NextResponse.json({ error: 'unknown_character' }, { status: 400 });
  }

  const { data, error } = await admin
    .from('story_hands')
    .upsert(parsed.data.hands.map((h) => ({ story_id: storyId, ...h })))
    .select('character_slug, writer, ink, updated_at');
  if (error) return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  return NextResponse.json({ hands: data });
}
