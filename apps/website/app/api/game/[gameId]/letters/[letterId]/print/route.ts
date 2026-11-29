import { NextResponse } from 'next/server';
import { getSessionUser, isCurrentUserAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { LETTER_PRINTS_BUCKET, printFileName, printPath, type PrintFormat } from '@/lib/letter-prints';
import type { InteractionRow, LetterPrintRow } from '@/lib/types/db';

// GET /api/game/[gameId]/letters/[letterId]/print[?format=svg&sheet=N]
// A Letter written by hand, as a download: the PDF for the Player who owns
// the Game (once the Letter has arrived) and for the admin; a sheet as SVG,
// ink only, for the admin. Redirects to a signed URL that lives one minute.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ gameId: string; letterId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { gameId, letterId } = await params;
  const query = new URL(request.url).searchParams;
  const format: PrintFormat = query.get('format') === 'svg' ? 'svg' : 'pdf';
  const sheet = Number(query.get('sheet') ?? 1);
  if (format === 'svg' && !(await isCurrentUserAdmin())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Through the reader's own client: RLS shows the Letter and its print only
  // to the Game's owner after visible_from, or to an admin.
  const supabase = await createClient();
  const [{ data: print }, { data: letter }] = await Promise.all([
    supabase.from('letter_prints').select('*').eq('interaction_id', letterId).eq('game_id', gameId).maybeSingle(),
    supabase.from('interactions').select('character_slug, story_date, letter_number').eq('id', letterId).maybeSingle(),
  ]);
  const path = print ? printPath(print as LetterPrintRow, format, sheet) : null;
  if (!letter || !path) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const { data: signed, error } = await createAdminClient()
    .storage.from(LETTER_PRINTS_BUCKET)
    .createSignedUrl(path, 60, {
      download: printFileName(letter as Pick<InteractionRow, 'character_slug' | 'story_date' | 'letter_number'>, format, sheet),
    });
  if (error || !signed) {
    console.error('letter print: could not sign', path, error);
    return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  }
  return NextResponse.redirect(signed.signedUrl);
}
