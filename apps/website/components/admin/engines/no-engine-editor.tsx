'use client';

import Link from 'next/link';
import { useTranslation } from '@imbustai/i18n';
import { Box, Typography } from '@imbustai/ds';
import { storyTitle } from '@/lib/story-i18n';
import type { StoryRow } from '@/lib/types/db';
import s from '../admin-styles.module.css';

export function NoEngineEditor({ story }: { story: StoryRow }) {
  const { t, locale } = useTranslation();
  return (
    <div>
      <Box marginBottom="6">
        <Link href={`/admin/stories/${story.id}`} className={s.mutedLink}>
          ← {storyTitle(story, locale)}
        </Link>
      </Box>
      <Typography variant="h2" as="h1">{t('engineEditor.title')}</Typography>
      <Typography variant="body" tone="muted">
        {t('engineEditor.noEditor').replace('{engine}', story.engine)}
      </Typography>
    </div>
  );
}
