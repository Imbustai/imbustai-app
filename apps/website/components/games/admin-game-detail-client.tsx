'use client';

import { useTranslation } from '@imbustai/i18n';
import Link from 'next/link';
import { printHref } from '@/lib/letter-prints';
import { storyTitle } from '@/lib/story-i18n';
import type { GameRow, InteractionRow, LetterPrintRow, StoryRow } from '@/lib/types/db';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Stack,
  Inline,
  Grid,
  Box,
  LetterContent,
  Typography,
} from '@imbustai/ds';
import styles from './games.module.css';

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString();
}

/** A Letter written by hand: the PDF on paper, and each sheet as SVG, ink only. */
function PrintLinks({ gameId, letterId, sheets }: { gameId: string; letterId: string; sheets: number }) {
  const { t } = useTranslation();
  if (!sheets) return null;
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <a href={printHref(gameId, letterId)}>{t('games.printPdf')}</a>
      </Button>
      {Array.from({ length: sheets }, (_, n) => (
        <Button key={n} size="sm" variant="ghost" asChild>
          <a href={printHref(gameId, letterId, 'svg', n + 1)}>
            {t('games.printSvgSheet').replace('{n}', String(n + 1))}
          </a>
        </Button>
      ))}
    </>
  );
}

export function AdminGameDetailClient({
  gameId,
  game,
  interactions,
  story,
  userEmail,
  prints = [],
}: {
  gameId: string;
  game: GameRow;
  interactions: InteractionRow[];
  story?: StoryRow;
  userEmail: string;
  /** Letters written by hand (@imbustai/letters). */
  prints?: LetterPrintRow[];
}) {
  const { t, locale } = useTranslation();
  const list = interactions;
  const printOf = new Map(prints.map((p) => [p.interaction_id, p]));
  const userCount = list.filter((i) => i.role === 'user').length;
  const aiCount = list.filter((i) => i.role === 'ai').length;

  return (
    <Stack gap="4">
      <Inline gap="4">
        <Button variant="link" size="sm" asChild>
          <Link href="/admin/games">← {t('games.adminBackToList')}</Link>
        </Button>
        <Button variant="link" size="sm" asChild>
          <Link href="/admin">{t('games.adminBackToDashboard')}</Link>
        </Button>
      </Inline>

      <Typography variant="h2">{t('games.gameDetail')}</Typography>
      {story ? (
        <Typography variant="body" tone="muted">
          {storyTitle(story, locale)}
        </Typography>
      ) : null}
      <Typography variant="caption" tone="muted" as="p">
        <span className={styles.monoSmall}>{gameId}</span>
      </Typography>

      <Grid columns={4} gap="4">
        <Card>
          <CardHeader>
            <CardDescription>{t('admin.user')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Typography variant="body">{userEmail}</Typography>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t('common.status')}</CardDescription>
          </CardHeader>
          <CardContent>
            {game.status === 'completed' ? (
              <Badge>{t('games.completed')}</Badge>
            ) : (
              <Badge variant="secondary">{t('games.inProgress')}</Badge>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t('admin.interactionCount')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Typography variant="caption">
              {locale === 'it'
                ? `${list.length} in totale (${aiCount} AI, ${userCount} utente)`
                : `${list.length} total (${aiCount} AI, ${userCount} user)`}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t('games.datesCard')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Typography variant="caption">
              {t('games.started')}: {formatDate(game.created_at)}
            </Typography>
            <Typography variant="caption">
              {t('games.completed')}: {formatDate(game.completed_at)}
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Box as="section" marginTop="6">
        <Typography variant="h3">{t('games.letters')}</Typography>
        <Typography variant="caption" tone="muted" as="p">
          <span className={styles.monoSmall}>{t('games.printsHint').replace('{id}', gameId)}</span>
        </Typography>
        <Stack gap="4" as="ol">
          {[...list].reverse().map((i) => (
            <li key={i.id} className={styles.interactionCard}>
              <Inline gap="2">
                <Badge variant={i.role === 'ai' ? 'default' : 'outline'}>
                  {i.role}
                </Badge>
                {i.kind && i.kind !== 'letter' ? (
                  <Badge variant="secondary">{t(`replyAdmin.kind.${i.kind}`)}</Badge>
                ) : null}
                <Typography variant="caption" tone="muted" as="span">
                  #{i.letter_number} · {formatDate(i.created_at)}
                </Typography>
                <PrintLinks gameId={gameId} letterId={i.id} sheets={printOf.get(i.id)?.sheets ?? 0} />
              </Inline>
              <Box marginTop="2">
                <LetterContent markdown={i.content} className={styles.letterContent} />
              </Box>
              {(i.enclosures ?? []).map((enc) => (
                <Box key={enc.key} marginTop="2">
                  <div className={styles.enclosurePanel}>
                    <Typography variant="caption" tone="muted">
                      📎 {enc.title}
                    </Typography>
                    <pre className={styles.letterContent}>{enc.body}</pre>
                  </div>
                </Box>
              ))}
            </li>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}
