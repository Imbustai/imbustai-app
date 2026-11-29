// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nProvider } from '@imbustai/i18n';
import en from '@/lib/i18n/en.json';
import itMessages from '@/lib/i18n/it.json';
import type { StoryRow } from '@/lib/types/db';
import { StoriesListClient } from './stories-list-client';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const messages = { en, it: itMessages } as Record<'en' | 'it', Record<string, unknown>>;

function story(id: string, engine: string): StoryRow {
  return { id, slug: id, title_it: id, title_en: id, engine, lifecycle: 'testing', is_published: false } as StoryRow;
}

afterEach(cleanup);

describe('StoriesListClient: the Engine column', () => {
  it("shows each Story's engine, and Edit opens the Story whatever its engine", () => {
    render(
      <I18nProvider messages={messages} fallbackLocale="en">
        <StoriesListClient stories={[story('voss-roma-1987', 'engine-voss'), story('first-light', 'engine-classic')]} gamesByStory={{}} />
      </I18nProvider>,
    );
    expect(screen.getByText('engine-voss')).toBeTruthy();
    expect(screen.getByText('engine-classic')).toBeTruthy();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/admin/stories/voss-roma-1987');
    expect(hrefs.some((h) => h?.endsWith('/engine'))).toBe(false);
  });
});
