/**
 * Briefs for the photographs still to be produced. The page shows the receive
 * brief on its placeholder; the hero brief is a note for replacing the current
 * postbox photo, which carries a real postal brand. Full prompts live in
 * `apps/website/moodboard/prompts-homepage.md`. Delete a brief when its photo
 * exists.
 */
export const VISUAL_BRIEFS = {
  hero: 'Cassetta delle lettere rossa italiana anni Ottanta, frontale, ritagliata, senza marchi (niente POSTE, niente adesivi con loghi). Sostituisce public/landing/cassetta.webp.',
  receive:
    'Foto dall’alto, in bianco e nero. Su un tavolo di cucina vero: busta aperta con bordo posta aerea, lettera di due fogli scritta a macchina con firma a penna, un telegramma, un ritaglio di giornale, una tazzina di caffè al bordo.',
} as const;
