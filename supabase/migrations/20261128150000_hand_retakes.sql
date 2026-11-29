-- Hand retakes: words a Hand writes illegibly, and the variant that reads.
--
-- PenGPT gets some words wrong in context (a hump too many on an n, «li»
-- for «ti»). Before printing a Letter, @imbustai/letters reads every word
-- back with a handwriting recogniser (TrOCR) and writes the ones it cannot
-- read again alone, with seeds 1…16, until one reads: a retake. Retakes are
-- kept per Hand and word, so a word fixed once is fixed in every later
-- Letter of that Hand, in every Game. A person's retakes in
-- packages/letters/hands.json win over these.
-- Only the print worker (service role) reads and writes: no policies.

create table public.hand_retakes (
  hand text not null,
  word text not null,
  retake jsonb not null check (jsonb_typeof(retake) in ('number', 'string')),
  basis text not null,
  reading text not null,
  score real not null,
  created_at timestamptz not null default now (),
  primary key (hand, word)
);

comment on table public.hand_retakes is
  'Retakes picked by reading: the seed (or split) that makes a word of a Hand legible. Written by the letters print worker.';
comment on column public.hand_retakes.hand is
  'A name in packages/letters/hands.json.';
comment on column public.hand_retakes.retake is
  'A seed (number) to write the word alone with, or a split such as "determi|nato".';
comment on column public.hand_retakes.basis is
  'The PenGPT writer and Hand version the seed was picked with; a retake picked on another basis is ignored.';
comment on column public.hand_retakes.reading is
  'What the recogniser read in the picked variant.';
comment on column public.hand_retakes.score is
  'The recogniser''s log probability that the variant says the word.';

alter table public.hand_retakes enable row level security;
