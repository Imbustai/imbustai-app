// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nProvider } from '@imbustai/i18n';
import en from '@/lib/i18n/en.json';
import itMessages from '@/lib/i18n/it.json';
import type { InteractionRow } from '@/lib/types/db';
import { PlayClient } from '../play-client';

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: null }) }) }) }),
  }),
}));

const messages = { en, it: itMessages } as Record<'en' | 'it', Record<string, unknown>>;

const letter: InteractionRow = {
  id: 'letter-29',
  game_id: 'game-1',
  role: 'ai',
  content: 'Roma, mercoledì 18 novembre 1987\n\nCaro Giacomo,\n\nla tua lettera è arrivata.\n\nFlorian',
  kind: 'letter',
  enclosures: [],
  letter_number: 29,
  visible_from: null,
  character_slug: 'voss',
  story_date: '1987-11-18',
  turn_id: null,
  created_at: '2026-11-12T12:00:00Z',
};

function renderMailbox(printed: string[]) {
  return render(
    <I18nProvider messages={messages} fallbackLocale="en">
      <PlayClient
        gameId="game-1"
        gameStatus="in_progress"
        storyTitleEn="Voss"
        storyTitleIt="Voss"
        dateLocale="it-IT"
        maxLettersPerTurn={3}
        initialStoryDate="1987-11-18"
        contacts={[{ slug: 'voss', name: 'Florian Voss', role: 'Agente' }]}
        initialLetters={[letter]}
        initialTurnNumbers={{}}
        allCharacters={[{ slug: 'voss', name: 'Florian Voss', role: 'Agente', kind: 'person' }]}
        rulesCard={null}
        printed={printed}
      />
    </I18nProvider>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PlayClient: Letters written by hand', () => {
  it('offers the PDF of a printed Letter', () => {
    renderMailbox(['letter-29']);
    const link = screen.getByRole('link', { name: /PDF/ });
    expect(link.getAttribute('href')).toBe('/api/game/game-1/letters/letter-29/print');
  });

  it('offers nothing for a Letter not printed yet', () => {
    renderMailbox([]);
    expect(screen.queryByRole('link', { name: /PDF/ })).toBeNull();
  });
});
