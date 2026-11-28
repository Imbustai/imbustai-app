/**
 * Writes a Game's Letters by hand and puts them where the Player and the
 * admin download them: a PDF on paper, and one SVG per sheet with ink only.
 *
 *   pnpm --filter @imbustai/letters prints --game <id> [--letters 22,29] [--proof] [--dry] [--force]
 *
 * Only Letters from a Character with a Hand (hands.json `characters`) are
 * printed; a Letter already printed with the same text and Hand is skipped.
 *   --proof  writes proof sheets instead (every word under the text it should
 *            say), to pick retakes before printing; nothing is uploaded
 *   --dry    writes the files under prints/games/ and uploads nothing
 *   --force  prints again even when nothing changed
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the
 * environment, falling back to apps/website/.env (the dev database).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { printJobs, storagePaths, type HandSpec, type LetterRow, type PrintRow } from '../src/prints';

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

function args() {
  const argv = process.argv.slice(2);
  const value = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const game = value('--game');
  if (!game) throw new Error('usage: prints --game <id> [--letters 22,29] [--proof] [--dry] [--force]');
  return {
    game,
    only: (value('--letters') ?? '').split(',').filter(Boolean).map(Number),
    proof: argv.includes('--proof'),
    dry: argv.includes('--dry'),
    force: argv.includes('--force'),
  };
}

/** The code that writes and lays out a page: a change to it reprints. */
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

async function main() {
  const opts = args();
  const env = websiteEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (env or apps/website/.env).');
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: game, error: gameError } = await db
    .from('games')
    .select('id, stories(slug)')
    .eq('id', opts.game)
    .single();
  if (gameError || !game) throw new Error(`game ${opts.game}: ${gameError?.message ?? 'not found'}`);
  const storySlug = (game.stories as unknown as { slug: string }).slug;

  const [{ data: letters, error: lettersError }, { data: prints, error: printsError }] = await Promise.all([
    db
      .from('interactions')
      .select('id, role, kind, character_slug, letter_number, content')
      .eq('game_id', opts.game)
      .order('letter_number'),
    db.from('letter_prints').select('interaction_id, fingerprint, pdf_path, svg_paths').eq('game_id', opts.game),
  ]);
  if (lettersError) throw new Error(`interactions: ${lettersError.message}`);
  if (printsError) throw new Error(`letter_prints: ${printsError.message}`);

  const hands = JSON.parse(readFileSync(join(ROOT, 'hands.json'), 'utf8')) as Record<string, HandSpec>;
  const jobs = printJobs({
    storySlug,
    letters: (letters ?? []) as LetterRow[],
    prints: (prints ?? []) as PrintRow[],
    hands,
    renderer: renderer(),
    only: opts.only,
  });
  if (!jobs.length) console.log(`No Letter to print in ${storySlug}: no Character of this Story has a Hand, or --letters matched none.`);

  for (const job of jobs) {
    const { letter } = job;
    const name = `${String(letter.letter_number).padStart(2, '0')}-${letter.character_slug}`;
    if (job.upToDate && !opts.force && !opts.proof) {
      console.log(`${name}: up to date`);
      continue;
    }
    const dir = join(ROOT, 'prints', 'games', opts.game.slice(0, 8), name);
    mkdirSync(dir, { recursive: true });
    const source = join(dir, 'lettera.md');
    writeFileSync(source, letter.content);

    if (opts.proof) {
      console.log(`${name}: proof`, python('proof', source, '--hand', job.hand, '--out', join(dir, 'proof.html')).trim().split('\n').join(' '));
      continue;
    }

    const done = JSON.parse(
      python('letter', source, '--hand', job.hand, '--out', join(dir, 'lettera.pdf'), '--svg', '--json'),
    ) as { pdf: string; svgs: string[]; sheets: number; paper: string };
    console.log(`${name}: ${done.sheets} sheets ${done.paper} -> ${dir}`);
    if (opts.dry) continue;

    const paths = storagePaths(opts.game, letter.id, job.fingerprint, done.sheets);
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
      game_id: opts.game,
      hand: job.hand,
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
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
