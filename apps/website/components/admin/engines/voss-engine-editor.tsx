'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@imbustai/i18n';
import { blocks, inkExtent, setSheet, sheetStyle, sheetSvg, PAPER, type Block, type Ink, type SheetStyle } from '@imbustai/letters/pen';
import {
  Badge,
  Box,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Inline,
  Input,
  Stack,
  Typography,
} from '@imbustai/ds';
import { penPool } from '@/lib/handwriting/pen-pool';
import { storyTitle } from '@/lib/story-i18n';
import type { StoryRow } from '@/lib/types/db';
import admin from '../admin-styles.module.css';
import s from './voss-engine-editor.module.css';

/** A Character that writes by hand, as the editor shows it. */
export interface CharacterHand {
  slug: string;
  name: string;
  role: string;
  defaultWriter: string;
  defaultInk: string;
  writer: string;
  ink: string;
  style: Partial<SheetStyle>;
  /** The opening of one of its Letters, in Letter Markdown, for the preview. */
  sample: string;
  /** A short line in its hand, for the gallery of hands. */
  salutation: string;
}

interface Choice {
  writer: string;
  ink: string;
}

const PRESETS: Array<{ key: string; ink: string }> = [
  { key: 'blueBlack', ink: '#1d2b5e' },
  { key: 'black', ink: '#26241f' },
  { key: 'blue', ink: '#1f3a93' },
  { key: 'sepia', ink: '#5b3a29' },
  { key: 'violet', ink: '#4b2e6b' },
  { key: 'green', ink: '#1f4d3a' },
];
const HEX = /^#[0-9a-f]{6}$/;
const PAGE = 8;

function useWriting(writer: string, bs: Block[], urgent: boolean) {
  const [inks, setInks] = useState<Ink[][]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setInks([]);
    setFailed(false);
    const put = (i: number, words: Ink[]) => {
      if (live) setInks((prev) => Object.assign([...prev], { [i]: words }));
    };
    const jobs = bs.map((b, i) => penPool().write(writer, b.text, { urgent, onWords: (w) => put(i, w) }));
    jobs.forEach((job, i) =>
      job.done.then((w) => put(i, w)).catch((err: Error) => {
        if (live && err.message !== 'cancelled') setFailed(true);
      }),
    );
    return () => {
      live = false;
      jobs.forEach((job) => job.cancel());
    };
  }, [writer, bs, urgent]);
  return { inks, failed };
}

function sheetOf(bs: Block[], inks: Ink[][], style: SheetStyle, ink: string, minHeight: number): string {
  const lines = setSheet(bs, inks, style);
  const last = lines[lines.length - 1];
  const height = last ? Math.min(PAPER[style.paper][1], last.y + style.line * 0.9) : minHeight;
  return sheetSvg(lines, style, ink, Math.max(height, minHeight));
}

/** The opening of the Character's Letter, written in the chosen hand and ink, filling in as the pen goes. */
function HandPreview({ writer, ink, style, sample }: { writer: string; ink: string; style: SheetStyle; sample: string }) {
  const { t } = useTranslation();
  const bs = useMemo(() => blocks(sample), [sample]);
  const { inks, failed } = useWriting(writer, bs, true);
  const total = bs.reduce((n, b) => n + b.text.split(' ').length, 0);
  const done = inks.reduce((n, w) => n + (w?.length ?? 0), 0);
  const svg = sheetOf(bs, inks, style, ink, 70);
  return (
    <Stack gap="2">
      <div className={`${s.sheet} ${done ? '' : s.sheetEmpty}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <Typography variant="caption" tone="muted">
        {failed
          ? t('engineEditor.previewFailed')
          : done < total
            ? t('engineEditor.writing').replace('{done}', String(done)).replace('{total}', String(total))
            : t('engineEditor.previewNote')}
      </Typography>
    </Stack>
  );
}

const TILE_BLOCK = (text: string): Block => ({ text, align: 'left', indent: false, gapBefore: 0, underline: new Set() });

/** One hand of the gallery: a short line in that writer's hand. */
function HandTile({ writer, text, ink, style, selected, onPick }: {
  writer: string;
  text: string;
  ink: string;
  style: SheetStyle;
  selected: boolean;
  onPick: () => void;
}) {
  const bs = useMemo(() => [TILE_BLOCK(text)], [text]);
  const { inks } = useWriting(writer, bs, false);
  const tile = useMemo<SheetStyle>(() => ({ ...style, paper: 'A5', margin: [2, 3, 2, 3], tilt: 0, drift: 0 }), [style]);
  let svg = '';
  if (inks[0]?.length) {
    // Cropped to the ink, so the line fills the tile.
    const lines = setSheet(bs, inks, tile);
    const { right, bottom } = inkExtent(lines);
    svg = sheetSvg(lines, tile, ink, bottom + tile.x_height * 2.2, right + 3);
  }
  return (
    <button type="button" className={`${s.tile} ${selected ? s.tileSelected : ''}`} onClick={onPick} aria-pressed={selected}>
      {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <Typography variant="caption" tone="muted">…</Typography>}
      <span className={s.tileLabel}>{writer}</span>
    </button>
  );
}

function HandCard({ character, value, writers, modelFailed, onChange }: {
  character: CharacterHand;
  value: Choice;
  writers: string[] | null;
  modelFailed: boolean;
  onChange: (next: Choice) => void;
}) {
  const { t } = useTranslation();
  const style = useMemo(() => sheetStyle(character.style), [character.style]);
  const [draftWriter, setDraftWriter] = useState(value.writer);
  const [draftInk, setDraftInk] = useState(value.ink);
  const [browsing, setBrowsing] = useState(false);
  const [offset, setOffset] = useState(0);
  const index = writers ? writers.indexOf(value.writer) : -1;

  useEffect(() => setDraftWriter(value.writer), [value.writer]);
  useEffect(() => setDraftInk(value.ink), [value.ink]);

  const pickWriter = (writer: string) => onChange({ ...value, writer });
  const pickInk = (ink: string) => onChange({ ...value, ink: ink.toLowerCase() });
  const step = (by: number) => writers && pickWriter(writers[(index + by + writers.length) % writers.length]);
  const random = () => writers && pickWriter(writers[Math.floor(Math.random() * writers.length)]);
  const writerOk = !writers || writers.includes(draftWriter);
  const openGallery = () => {
    setOffset(Math.max(0, index));
    setBrowsing(true);
  };
  const page = writers ? Array.from({ length: PAGE }, (_, i) => writers[(offset + i) % writers.length]) : [];
  const changed = value.writer !== character.defaultWriter || value.ink !== character.defaultInk;

  return (
    <Card>
      <CardHeader>
        <Inline gap="3" align="baseline">
          <CardTitle>{character.name}</CardTitle>
          {changed ? <Badge variant="secondary">{t('engineEditor.changed')}</Badge> : null}
        </Inline>
        <CardDescription>{character.role}</CardDescription>
      </CardHeader>
      <CardContent>
        <Stack gap="6">
          <div className={s.layout}>
            <Stack gap="6">
              <Stack gap="2">
                <Typography variant="caption" tone="muted" as="label">{t('engineEditor.hand')}</Typography>
                <Inline gap="2" wrap={false}>
                  <div className={s.mono}>
                    <Input
                      value={draftWriter}
                      aria-invalid={!writerOk}
                      aria-label={t('engineEditor.hand')}
                      onChange={(e) => setDraftWriter(e.target.value.trim().toLowerCase())}
                      onBlur={() => (writers?.includes(draftWriter) ? pickWriter(draftWriter) : setDraftWriter(value.writer))}
                      onKeyDown={(e) => e.key === 'Enter' && writers?.includes(draftWriter) && pickWriter(draftWriter)}
                    />
                  </div>
                  <Button size="sm" variant="outline" onClick={() => step(-1)} disabled={!writers} aria-label={t('engineEditor.previous')}>←</Button>
                  <Button size="sm" variant="outline" onClick={() => step(1)} disabled={!writers} aria-label={t('engineEditor.next')}>→</Button>
                </Inline>
                {!writerOk ? <p className={admin.errorTextSmall}>{t('engineEditor.unknownWriter')}</p> : null}
                <Inline gap="2">
                  <Button size="sm" variant="outline" onClick={() => (browsing ? setBrowsing(false) : openGallery())} disabled={!writers}>
                    {browsing ? t('engineEditor.closeGallery') : t('engineEditor.browse')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={random} disabled={!writers}>{t('engineEditor.random')}</Button>
                </Inline>
                <Typography variant="caption" tone="muted">
                  {writers
                    ? t('engineEditor.handOf').replace('{n}', String(index + 1)).replace('{total}', String(writers.length))
                    : modelFailed ? t('engineEditor.modelFailed') : t('engineEditor.loadingModel')}
                </Typography>
              </Stack>

              <Stack gap="2">
                <Typography variant="caption" tone="muted" as="label">{t('engineEditor.penColor')}</Typography>
                <div className={s.colorRow}>
                  <input
                    type="color"
                    className={s.colorInput}
                    value={value.ink}
                    onChange={(e) => pickInk(e.target.value)}
                    aria-label={t('engineEditor.penColor')}
                  />
                  <div className={s.mono}>
                    <Input
                      value={draftInk}
                      aria-label={t('engineEditor.penColor')}
                      onChange={(e) => {
                        const next = e.target.value.trim().toLowerCase();
                        setDraftInk(next);
                        if (HEX.test(next)) pickInk(next);
                      }}
                      onBlur={() => setDraftInk(value.ink)}
                    />
                  </div>
                </div>
                <div className={s.swatches}>
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className={`${s.swatch} ${value.ink === p.ink ? s.swatchActive : ''}`}
                      style={{ background: p.ink }}
                      title={t(`engineEditor.inks.${p.key}`)}
                      aria-label={t(`engineEditor.inks.${p.key}`)}
                      onClick={() => pickInk(p.ink)}
                    />
                  ))}
                </div>
              </Stack>

              {changed ? (
                <Box>
                  <Button size="sm" variant="link" onClick={() => onChange({ writer: character.defaultWriter, ink: character.defaultInk })}>
                    {t('engineEditor.reset').replace('{writer}', character.defaultWriter)}
                  </Button>
                </Box>
              ) : null}
            </Stack>

            <HandPreview writer={value.writer} ink={value.ink} style={style} sample={character.sample} />
          </div>

          {browsing && writers ? (
            <Stack gap="3">
              <Inline gap="3" justify="space-between">
                <Typography variant="body">{t('engineEditor.galleryHint')}</Typography>
                <Inline gap="2">
                  <Button size="sm" variant="outline" onClick={() => setOffset((o) => (o - PAGE + writers.length) % writers.length)}>
                    ← {t('engineEditor.previousHands')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setOffset((o) => (o + PAGE) % writers.length)}>
                    {t('engineEditor.nextHands')} →
                  </Button>
                </Inline>
              </Inline>
              <div className={s.gallery}>
                {page.map((w) => (
                  <HandTile
                    key={w}
                    writer={w}
                    text={character.salutation}
                    ink={value.ink}
                    style={style}
                    selected={w === value.writer}
                    onPick={() => pickWriter(w)}
                  />
                ))}
              </div>
            </Stack>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function VossEngineEditor({ story, characters }: { story: StoryRow; characters: CharacterHand[] }) {
  const { t, locale } = useTranslation();
  const initial = useMemo(
    () => Object.fromEntries(characters.map((c) => [c.slug, { writer: c.writer, ink: c.ink }])) as Record<string, Choice>,
    [characters],
  );
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [writers, setWriters] = useState<string[] | null>(null);
  const [modelFailed, setModelFailed] = useState(false);

  useEffect(() => {
    penPool().writers().then(setWriters).catch(() => setModelFailed(true));
  }, []);

  const dirty = characters.some((c) => values[c.slug].writer !== saved[c.slug].writer || values[c.slug].ink !== saved[c.slug].ink);

  async function save() {
    setStatus('saving');
    const res = await fetch(`/api/admin/stories/${story.id}/hands`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hands: characters.map((c) => ({ character_slug: c.slug, ...values[c.slug] })) }),
    }).catch(() => null);
    if (!res?.ok) {
      setStatus('error');
      return;
    }
    setSaved(values);
    setStatus('saved');
  }

  return (
    <div>
      <Box marginBottom="6">
        <Inline gap="4">
          <Link href="/admin/stories" className={admin.mutedLink}>← {t('storiesAdmin.backToList')}</Link>
          <Link href={`/admin/stories/${story.id}`} className={admin.mutedLink}>{storyTitle(story, locale)}</Link>
        </Inline>
      </Box>

      <Inline gap="3" align="baseline">
        <Typography variant="h2" as="h1">{t('engineEditor.title')}</Typography>
        <Badge variant="outline">{story.engine}</Badge>
      </Inline>
      <Typography variant="body" tone="muted">{t('engineEditor.subtitle')}</Typography>

      <Box marginTop="6">
        <Stack gap="6">
          {characters.map((c) => (
            <HandCard
              key={c.slug}
              character={c}
              value={values[c.slug]}
              writers={writers}
              modelFailed={modelFailed}
              onChange={(next) => {
                setValues((v) => ({ ...v, [c.slug]: next }));
                setStatus('idle');
              }}
            />
          ))}

          <div className={s.saveBar}>
            <Inline gap="4" justify="space-between">
              <Typography variant="caption" tone="muted">{t('engineEditor.saveNote')}</Typography>
              <Inline gap="3">
                <Typography variant="caption" tone="muted" as="span">
                  {status === 'saved' ? t('engineEditor.saved')
                    : status === 'error' ? t('engineEditor.saveFailed')
                      : dirty ? t('engineEditor.unsaved') : ''}
                </Typography>
                <Button onClick={save} disabled={!dirty || status === 'saving'}>
                  {status === 'saving' ? t('engineEditor.saving') : t('engineEditor.save')}
                </Button>
              </Inline>
            </Inline>
          </div>
        </Stack>
      </Box>
    </div>
  );
}
