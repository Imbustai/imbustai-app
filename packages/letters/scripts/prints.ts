/**
 * Writes Letters by hand and puts them where the Player and the admin
 * download them: a PDF of ink alone, and one SVG per sheet, line by line.
 *
 *   pnpm --filter @imbustai/letters prints --game <id> [--letters 22,29] [--proof] [--dry] [--force] [--no-pick]
 *   pnpm --filter @imbustai/letters prints --all [--watch 60]
 *
 * Only Letters from a Character with a Hand (hands.json `characters`) are
 * printed. Before printing, every word is read back (TrOCR) and the ones
 * that do not read are written again until one does; the retakes it picks
 * are kept in hand_retakes, for every later Letter of that Hand.
 *   --game     one Game: prints what is missing or changed since its print
 *   --all      every Game: prints the Letters that have no print yet
 *   --watch N  --all again every N seconds, for ever: the print worker
 *   --proof    writes proof sheets instead (every word under the text it should
 *              say), to check by eye; nothing is uploaded
 *   --dry      writes the files under prints/games/ and uploads nothing
 *   --force    prints again even when nothing changed
 *   --no-pick  prints as the Hand writes, without reading it back
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the
 * environment, falling back to apps/website/.env (the dev database).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { handed, printJobs, storagePaths, type HandSpec, type LetterRow, type PrintRow, type StoryHand } from '../src/prints';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PYTHON = join(ROOT, '.venv', 'bin', 'python');
const BUCKET = 'letter-prints';

function websiteEnv(): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    for (const line of readFileSync(resolve(ROOT, '../../apps/website/.env'), 'utf8').split('\n')) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (match) vars[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // rely on process.env
  }
  return vars;
}

const USAGE = 'usage: prints --game <id> [--letters 22,29] [--proof] [--dry] [--force] [--no-pick] | prints --all [--watch 60]';

interface Options {
  game?: string;
  all: boolean;
  watch: number;
  only: number[];
  proof: boolean;
  dry: boolean;
  force: boolean;
  pick: boolean;
}

function args(): Options {
  const argv = process.argv.slice(2);
  const value = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const watch = Number(value('--watch') ?? 0);
  const opts: Options = {
    game: value('--game'),
    all: argv.includes('--all') || watch > 0,
    watch,
    only: (value('--letters') ?? '').split(',').filter(Boolean).map(Number),
    proof: argv.includes('--proof'),
    dry: argv.includes('--dry'),
    force: argv.includes('--force'),
    pick: !argv.includes('--no-pick'),
  };
  if (!opts.game === !opts.all || Number.isNaN(watch)) throw new Error(USAGE);
  return opts;
}

/** The code that writes, reads and lays out a page: a change to it reprints. */
function renderer(): string[] {
  const dir = join(ROOT, 'letters');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.py'))
    .sort()
    .map((f) => readFileSync(join(dir, f), 'utf8'));
}

function python(...argv: string[]): string {
  return execFileSync(PYTHON, ['-m', 'letters', ...argv], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

function database(): SupabaseClient {
  const env = websiteEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (env or apps/website/.env).');
  return createClient(url, key, { auth: { persistSession: false } });
}

type LetterWithGame = LetterRow & { game_id: string; games: { story_id: string; stories: { slug: string } } };

/** One Game's Letters that need a print, grouped with their Story. */
interface Batch {
  gameId: string;
  storyId: string;
  storySlug: string;
  letters: LetterRow[];
  prints: PrintRow[];
}

const LETTER = 'id, game_id, role, kind, character_slug, letter_number, content, games!inner(story_id, stories!inner(slug))';

async function oneGame(db: SupabaseClient, gameId: string): Promise<Batch[]> {
  const [{ data: letters, error: lettersError }, { data: prints, error: printsError }] = await Promise.all([
    db.from('interactions').select(LETTER).eq('game_id', gameId).order('letter_number'),
    db.from('letter_prints').select('interaction_id, fingerprint, pdf_path, svg_paths').eq('game_id', gameId),
  ]);
  if (lettersError) throw new Error(`interactions: ${lettersError.message}`);
  if (printsError) throw new Error(`letter_prints: ${printsError.message}`);
  const rows = (letters ?? []) as unknown as LetterWithGame[];
  if (!rows.length) return [];
  return [{ gameId, storyId: rows[0].games.story_id, storySlug: rows[0].games.stories.slug, letters: rows, prints: (prints ?? []) as PrintRow[] }];
}

/** Every Game's Letters by a Character with a Hand that have no print yet. */
async function unprinted(db: SupabaseClient, hands: Record<string, HandSpec>): Promise<Batch[]> {
  const { stories, characters } = handed(hands);
  if (!stories.length) return [];
  const rows: LetterWithGame[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('interactions')
      .select(`${LETTER}, letter_prints(interaction_id)`)
      .eq('role', 'ai')
      .in('character_slug', characters)
      .in('games.stories.slug', stories)
      .is('letter_prints', null)
      .order('created_at')
      .range(from, from + 999);
    if (error) throw new Error(`interactions: ${error.message}`);
    rows.push(...((data ?? []) as unknown as LetterWithGame[]));
    if ((data ?? []).length < 1000) break;
  }
  const batches = new Map<string, Batch>();
  for (const row of rows) {
    const batch = batches.get(row.game_id) ?? { gameId: row.game_id, storyId: row.games.story_id, storySlug: row.games.stories.slug, letters: [], prints: [] };
    batch.letters.push(row);
    batches.set(row.game_id, batch);
  }
  return [...batches.values()];
}

/** The retakes picked for a Hand so far, every page of them. */
async function learnedRetakes(db: SupabaseClient, hand: string) {
  const rows: Array<{ word: string; retake: number | string; basis: string }> = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('hand_retakes')
      .select('word, retake, basis')
      .eq('hand', hand)
      .order('word')
      .range(from, from + 999);
    if (error) throw new Error(`hand_retakes: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) return rows;
  }
}

interface Written {
  pdf: string;
  svgs: string[];
  sheets: number;
  paper: string;
  ink: string;
  picked?: Array<{ word: string; retake: number | string; basis: string; reading: string; score: number }>;
  reading?: { checked: number; illegible: number; picked: number; unread: string[] };
}

/** Writes, uploads and records one Game's Letters; returns the ids it failed on. */
async function printBatch(db: SupabaseClient, batch: Batch, opts: Options, hands: Record<string, HandSpec>, skip: Set<string>) {
  const failed: string[] = [];
  // The writer and ink the admin chose for this Story's Characters (the Story page).
  const { data: chosen, error: chosenError } = await db
    .from('story_hands')
    .select('character_slug, writer, ink')
    .eq('story_id', batch.storyId);
  if (chosenError) throw new Error(`story_hands: ${chosenError.message}`);
  const jobs = printJobs({
    storySlug: batch.storySlug,
    letters: batch.letters,
    prints: batch.prints,
    hands,
    renderer: renderer(),
    only: opts.only,
    chosen: (chosen ?? []) as StoryHand[],
  });
  if (!jobs.length && opts.game) console.log(`No Letter to print in ${batch.storySlug}: no Character of this Story has a Hand, or --letters matched none.`);

  for (const job of jobs) {
    const { letter } = job;
    const name = `${batch.gameId.slice(0, 8)} ${String(letter.letter_number).padStart(2, '0')}-${letter.character_slug}`;
    if (job.upToDate && !opts.force && !opts.proof) {
      console.log(`${name}: up to date`);
      continue;
    }
    if (skip.has(`${letter.id}:${job.fingerprint}`)) continue;
    const dir = join(ROOT, 'prints', 'games', batch.gameId.slice(0, 8), name.split(' ')[1]);
    mkdirSync(dir, { recursive: true });
    const source = join(dir, 'lettera.md');
    writeFileSync(source, letter.content);

    try {
      if (opts.proof) {
        console.log(`${name}: proof`, python('proof', source, '--hand', job.hand, '--out', join(dir, 'proof.html')).trim().split('\n').join(' '));
        continue;
      }

      const argv = ['letter', source, '--hand', job.hand, '--writer', job.writer, '--ink', job.ink, '--out', join(dir, 'lettera.pdf'), '--svg', '--json'];
      if (opts.pick) {
        writeFileSync(join(dir, 'learned.json'), JSON.stringify(await learnedRetakes(db, job.hand)));
        argv.push('--pick', '--learned', join(dir, 'learned.json'));
      }
      const started = Date.now();
      const done = JSON.parse(python(...argv)) as Written;
      const seconds = Math.round((Date.now() - started) / 1000);
      const read = done.reading
        ? `; read ${done.reading.checked} words, ${done.reading.illegible} illegible, ${done.reading.picked} retaken` +
          (done.reading.unread.length ? `, still unclear: ${done.reading.unread.join(' ')}` : '')
        : '';
      console.log(`${name}: ${done.sheets} sheets ${done.paper}, ${job.writer} in ${done.ink}, in ${seconds}s${read}`);

      if (done.picked?.length && !opts.dry) {
        const { error } = await db
          .from('hand_retakes')
          .upsert(done.picked.map((p) => ({ hand: job.hand, ...p })));
        if (error) throw new Error(`hand_retakes: ${error.message}`);
      }
      if (opts.dry) continue;

      const paths = storagePaths(batch.gameId, letter.id, job.fingerprint, done.sheets);
      const files: Array<[string, string, string]> = [
        [done.pdf, paths.pdf, 'application/pdf'],
        ...done.svgs.map((s, i): [string, string, string] => [s, paths.svgs[i], 'image/svg+xml']),
      ];
      for (const [local, remote, contentType] of files) {
        const { error } = await db.storage.from(BUCKET).upload(remote, readFileSync(local), { contentType, upsert: true });
        if (error) throw new Error(`upload ${remote}: ${error.message}`);
      }
      const { error: rowError } = await db.from('letter_prints').upsert({
        interaction_id: letter.id,
        game_id: batch.gameId,
        hand: job.hand,
        ink: done.ink,
        paper: done.paper,
        sheets: done.sheets,
        pdf_path: paths.pdf,
        svg_paths: paths.svgs,
        fingerprint: job.fingerprint,
      });
      if (rowError) throw new Error(`letter_prints: ${rowError.message}`);
      // The print it replaces: other files, under the old fingerprint.
      const stale = job.previous ? [job.previous.pdf_path, ...job.previous.svg_paths].filter((p) => !files.some((f) => f[1] === p)) : [];
      if (stale.length) await db.storage.from(BUCKET).remove(stale);
      console.log(`${name}: uploaded (${files.length} files)`);
      // The worker keeps nothing on disk once a print is in the bucket.
      if (opts.all) rmSync(dir, { recursive: true, force: true });
    } catch (err) {
      console.error(`${name}: failed: ${err instanceof Error ? err.message : err}`);
      failed.push(`${letter.id}:${job.fingerprint}`);
      if (!opts.all) throw err;
    }
  }
  return failed;
}

async function main() {
  const opts = args();
  const db = database();
  const hands = JSON.parse(readFileSync(join(ROOT, 'hands.json'), 'utf8')) as Record<string, HandSpec>;
  // In watch mode a Letter that failed is not tried again with the same text and code until a restart.
  const skip = new Set<string>();
  for (;;) {
    const batches = opts.game ? await oneGame(db, opts.game) : await unprinted(db, hands);
    if (opts.game && !batches.length) throw new Error(`game ${opts.game}: no Letters, or not found`);
    for (const batch of batches) for (const id of await printBatch(db, batch, opts, hands, skip)) skip.add(id);
    if (!opts.watch) break;
    await new Promise((r) => setTimeout(r, opts.watch * 1000));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
