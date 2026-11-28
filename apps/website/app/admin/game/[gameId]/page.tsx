import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminGameDetailClient } from '@/components/games/admin-game-detail-client';
import { GameCostBreakdown } from '@/components/games/game-cost-breakdown';
import { RunPanel } from '@/components/games/run-panel';
import {
  ReplyWorkflowPanel,
  TestHarnessCard,
} from '@/components/games/reply-workflow-panel';
import { Box } from '@imbustai/ds';
import { loadGameHost, playerStatus } from '@/lib/game-host';
import type {
  AiCallRow,
  AiDraftRow,
  GameRow,
  InteractionRow,
  InteractionTurnRow,
  LetterPrintRow,
  RunRow,
  StoryCharacterRow,
  StoryRow,
} from '@/lib/types/db';

export const dynamic = 'force-dynamic';

export default async function AdminGameDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ run?: string }>;
}) {
  const { gameId } = await params;
  const { run: runParam } = await searchParams;
  const admin = createAdminClient();

  const { data: game, error } = await admin
    .from('games')
    .select('*')
    .eq('id', gameId)
    .single();

  if (error || !game) notFound();

  const g = game as GameRow;

  const [
    { data: interactions },
    { data: story },
    { data: characters },
    { data: openTurn },
    { data: calls },
    { data: run },
    { data: prints },
  ] =
    await Promise.all([
      admin
        .from('interactions')
        .select('*')
        .eq('game_id', gameId)
        .order('letter_number', { ascending: true })
        .order('created_at', { ascending: true }),
      admin.from('stories').select('*').eq('id', g.story_id).single(),
      admin
        .from('story_characters')
        .select('*')
        .eq('story_id', g.story_id)
        .order('sort_order'),
      admin
        .from('interaction_turns')
        .select('*')
        .eq('game_id', gameId)
        .neq('status', 'sent')
        .maybeSingle(),
      admin.from('ai_calls').select('*').eq('game_id', gameId).order('created_at', { ascending: true }),
      admin.from('runs').select('*').eq('game_id', gameId).maybeSingle(),
      admin.from('letter_prints').select('*').eq('game_id', gameId),
    ]);
  const callRows = (calls ?? []) as AiCallRow[];
  const runRow = (run as RunRow | null) ?? null;
  // Spend no draft snapshot carries: game start, applyTurn, edits' validation,
  // failed generations. A generation's own calls are already on its draft.
  const extraSpendUsd = callRows
    .filter((c) => !(c.draft_id && (c.hook === 'generateTurn' || c.hook === 'generateEpilogue')))
    .reduce((acc, c) => acc + Number(c.cost_usd), 0);

  let latestDraft: AiDraftRow | null = null;
  if (openTurn) {
    const { data: draft } = await admin
      .from('ai_drafts')
      .select('*')
      .eq('turn_id', (openTurn as InteractionTurnRow).id)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    latestDraft = (draft as AiDraftRow | null) ?? null;
  }

  const { data: userRes } = await admin.auth.admin.getUserById(g.user_id);
  const userEmail = userRes?.user?.email ?? g.user_id;

  const { data: allTurns } = await admin
    .from('interaction_turns')
    .select('id, turn_number')
    .eq('game_id', gameId);
  const turnNumbers: Record<string, number> = {};
  for (const tr of (allTurns ?? []) as Pick<InteractionTurnRow, 'id' | 'turn_number'>[]) {
    turnNumbers[tr.id] = tr.turn_number;
  }
  const turnIds = Object.keys(turnNumbers);
  let costDrafts: AiDraftRow[] = [];
  if (turnIds.length) {
    const { data: drafts } = await admin
      .from('ai_drafts')
      .select('*')
      .in('turn_id', turnIds);
    costDrafts = (drafts ?? []) as AiDraftRow[];
  }

  // The test harness writes as the Player, so it offers the Player's contacts.
  // This page is the admin's way in when a Game is broken, so it never fails on them.
  let contacts: Array<{ slug: string; name: string }> = [];
  if (g.status === 'in_progress') {
    try {
      contacts = playerStatus(await loadGameHost(admin, g)).contacts;
    } catch (err) {
      console.error('could not load the game through its engine', err);
    }
  }

  const interactionList = (interactions ?? []) as InteractionRow[];
  const characterList = (characters ?? []) as StoryCharacterRow[];
  const turnRow = (openTurn as InteractionTurnRow | null) ?? null;

  return (
    <Box maxWidth="4xl" marginX="auto">
      {runRow ? (
        <Box marginBottom="8">
          <RunPanel
            run={runRow}
            calls={callRows}
            spentUsd={callRows.reduce((acc, c) => acc + Number(c.cost_usd), 0)}
            autoPlay={runParam === 'play'}
          />
        </Box>
      ) : null}
      <ReplyWorkflowPanel
        gameId={gameId}
        game={g}
        story={(story as StoryRow | null) ?? null}
        characters={characterList}
        openTurn={turnRow}
        latestDraft={latestDraft}
        turnLetters={
          turnRow ? interactionList.filter((i) => i.turn_id === turnRow.id) : []
        }
      />
      <Box marginTop="8">
        <GameCostBreakdown
          drafts={costDrafts}
          extraSpendUsd={extraSpendUsd}
          turnNumbers={turnNumbers}
          characters={characterList}
        />
      </Box>
      <Box marginTop="8">
        <AdminGameDetailClient
          gameId={gameId}
          game={g}
          interactions={interactionList}
          story={(story as StoryRow | null) ?? undefined}
          userEmail={userEmail}
          prints={(prints ?? []) as LetterPrintRow[]}
        />
      </Box>
      <TestHarnessCard
        gameId={gameId}
        game={g}
        contacts={contacts}
        hasOpenTurn={turnRow !== null}
      />
    </Box>
  );
}
