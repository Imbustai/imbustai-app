// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nProvider } from '@imbustai/i18n';
import en from '@/lib/i18n/en.json';
import itMessages from '@/lib/i18n/it.json';
import type { GameRow, InteractionRow, LetterPrintRow } from '@/lib/types/db';
import { AdminGameDetailClient } from './admin-game-detail-client';

const messages = { en, it: itMessages } as Record<'en' | 'it', Record<string, unknown>>;

const game = { id: 'game-1', status: 'in_progress', created_at: '2026-11-10T00:00:00Z', completed_at: null } as GameRow;

function letter(id: string, n: number): InteractionRow {
  return {
    id,
    game_id: 'game-1',
    role: 'ai',
    content: 'Caro Giacomo,',
    kind: 'letter',
    enclosures: [],
    letter_number: n,
    visible_from: null,
    character_slug: 'voss',
    story_date: '1987-11-18',
    turn_id: null,
    created_at: '2026-11-12T12:00:00Z',
  };
}

const print = { interaction_id: 'letter-29', game_id: 'game-1', sheets: 2 } as LetterPrintRow;

afterEach(cleanup);

describe('AdminGameDetailClient: Letters written by hand', () => {
  it('links the PDF and every sheet as SVG, only for printed Letters', () => {
    render(
      <I18nProvider messages={messages} fallbackLocale="en">
        <AdminGameDetailClient
          gameId="game-1"
          game={game}
          interactions={[letter('letter-22', 22), letter('letter-29', 29)]}
          userEmail="player@example.com"
          prints={[print]}
        />
      </I18nProvider>,
    );
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toContain('/api/game/game-1/letters/letter-29/print');
    expect(links).toContain('/api/game/game-1/letters/letter-29/print?format=svg&sheet=1');
    expect(links).toContain('/api/game/game-1/letters/letter-29/print?format=svg&sheet=2');
    expect(links.filter((h) => h?.includes('letter-22'))).toEqual([]);
  });
});
