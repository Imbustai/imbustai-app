-- Story hands: the PenGPT writer and the pen colour each Character of a Story
-- writes its Letters with, chosen in the admin's Engine editor.
--
-- packages/letters/hands.json still says which Characters write by hand and
-- how they set a page (size, spacing, margins, retakes picked by eye); a row
-- here overrides the writer and the ink for one Story. With no row, the
-- Hand's own writer and ink apply. The print worker reads it; only the admin
-- (service role) writes it.

create table public.story_hands (
  story_id uuid not null references public.stories (id) on delete cascade,
  character_slug text not null,
  writer text not null check (writer ~ '^[a-z0-9]{5}$'),
  ink text not null check (ink ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now (),
  updated_at timestamptz not null default now (),
  primary key (story_id, character_slug)
);

comment on table public.story_hands is
  'The writer and pen colour a Character of a Story writes by hand with, set in the admin Engine editor.';
comment on column public.story_hands.writer is
  'A PenGPT writer id (one of the model''s 1,192 hands), e.g. x4xl0.';
comment on column public.story_hands.ink is
  'The pen colour, as #rrggbb.';

create trigger story_hands_set_updated_at
  before update on public.story_hands
  for each row
  execute function public.set_updated_at ();

alter table public.story_hands enable row level security;
