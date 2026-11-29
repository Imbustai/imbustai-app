// The opening of a Letter, for a handwriting preview: place and date, the
// salutation, and the first paragraph up to a sentence's end (about `words`).

const FALLBACK = 'Roma, lunedì 5 ottobre 1987\n\nCaro Giacomo,\n\nti scrivo due righe per dirti che sto bene.';

export function letterExcerpt(markdown: string, words = 34): { text: string; salutation: string } {
  const paras = (markdown.trim() || FALLBACK).split(/\n\s*\n/).map((p) => p.trim().split(/\s+/).join(' ')).filter(Boolean);
  const head: string[] = [];
  let at = 0;
  if (paras[0] && /,\s*(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|\d)/i.test(paras[0])) head.push(paras[at++]);
  let salutation = '';
  if (paras[at]?.endsWith(',') && paras[at].length < 40) {
    salutation = paras[at];
    head.push(paras[at++]);
  }
  const body = (paras[at] ?? '').split(' ');
  let cut = Math.min(words, body.length);
  for (let i = Math.min(words, body.length); i >= Math.floor(words * 0.6); i--) {
    if (/[.!?]$/.test(body[i - 1] ?? '')) {
      cut = i;
      break;
    }
  }
  const first = body.slice(0, cut).join(' ');
  return { text: [...head, first].filter(Boolean).join('\n\n'), salutation: salutation || (head[0] ?? first.split(' ').slice(0, 3).join(' ')) };
}
