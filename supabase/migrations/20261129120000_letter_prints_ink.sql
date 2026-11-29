-- Letter prints record their pen colour, next to the Hand that wrote them.
--
-- The PDF is ink alone, with no paper behind it, so a Player who prints it
-- at home gets no edges; the colour of that ink is the Hand's (style.ink in
-- packages/letters/hands.json) and is kept on each print, as `hand` is.

alter table public.letter_prints add column ink text;

update public.letter_prints set ink = '#1d2b5e' where ink is null and hand = 'voss';

alter table public.letter_prints
  alter column ink set not null,
  add constraint letter_prints_ink_hex check (ink ~ '^#[0-9a-f]{6}$');

comment on column public.letter_prints.ink is
  'The pen colour the Letter was written in, as #rrggbb: the Hand''s style.ink.';
