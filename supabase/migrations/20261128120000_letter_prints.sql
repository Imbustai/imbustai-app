-- Letter prints: a Character's Letter written by hand, as files to download.
--
-- @imbustai/letters writes a Letter with the Character's Hand (PenGPT) and
-- uploads two copies to the private letter-prints bucket:
--   - a PDF on coloured paper, one page per sheet, for the Player and the admin;
--   - one SVG per sheet, ink only, no paper, for the admin to finish in a
--     vector editor and print on real paper.
-- One print per Letter; printing again replaces it. Only the service role
-- writes (the prints command); downloads go through a Route Handler that
-- signs a short-lived URL after its own ownership or admin check.

create table public.letter_prints (
  interaction_id uuid primary key references public.interactions (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete cascade,
  hand text not null,
  paper text not null,
  sheets integer not null check (sheets > 0),
  pdf_path text not null,
  svg_paths text[] not null,
  fingerprint text not null,
  created_at timestamptz not null default now (),
  updated_at timestamptz not null default now ()
);

comment on table public.letter_prints is
  'A Letter written by hand by @imbustai/letters: storage paths in the letter-prints bucket.';
comment on column public.letter_prints.hand is
  'The Hand that wrote it, a name in packages/letters/hands.json.';
comment on column public.letter_prints.fingerprint is
  'Hash of the Letter text and the Hand as printed; the prints command reprints when it changes.';

create index letter_prints_game_id_idx on public.letter_prints (game_id);

create trigger letter_prints_set_updated_at
  before update on public.letter_prints
  for each row
  execute function public.set_updated_at ();

alter table public.letter_prints enable row level security;

-- Whoever may read the Letter may see its print: the subquery runs under the
-- reader's own interactions policy (owner after visible_from, or admin).
create policy letter_prints_select_with_letter on public.letter_prints
  for select using (
    exists (
      select 1
      from public.interactions i
      where i.id = letter_prints.interaction_id
    )
  );

-- Private bucket: no storage policies, so only the service role reads and writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letter-prints', 'letter-prints', false, 20971520, array['application/pdf', 'image/svg+xml'])
on conflict (id) do nothing;
