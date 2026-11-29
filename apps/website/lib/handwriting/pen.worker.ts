/// <reference lib="webworker" />
// Writes by hand off the main thread: the PenGPT model (fetched once from
// /api/admin/pengpt) and @imbustai/letters' TypeScript pen. A job is one
// block of text in one writer's hand; finished words are posted as they come.

import { Pen, writeWords, type Ink } from '@imbustai/letters/pen';

export type PenRequest =
  | { id: number; type: 'writers' }
  | { id: number; type: 'write'; writer: string; text: string };

export type PenReply =
  | { id: number; type: 'writers'; writers: string[] }
  | { id: number; type: 'words'; words: Ink[] }
  | { id: number; type: 'done'; words: Ink[] }
  | { id: number; type: 'error'; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let pen: Promise<Pen> | null = null;

function load(): Promise<Pen> {
  // Absolute: in development the worker runs from a blob: URL, which has no path to resolve against.
  pen ??= fetch(new URL('/api/admin/pengpt', scope.location.origin))
    .then((res) => {
      if (!res.ok) throw new Error(`model ${res.status}`);
      return res.arrayBuffer();
    })
    .then((bytes) => Pen.load(bytes))
    .catch((err) => {
      pen = null;
      throw err;
    });
  return pen;
}

scope.onmessage = async (event: MessageEvent<PenRequest>) => {
  const job = event.data;
  const reply = (message: PenReply) => scope.postMessage(message);
  try {
    const p = await load();
    if (job.type === 'writers') {
      reply({ id: job.id, type: 'writers', writers: p.writers.filter(Boolean) });
      return;
    }
    if (!p.writers.includes(job.writer)) throw new Error(`unknown writer ${job.writer}`);
    const words = writeWords(p, job.text, job.writer, (so) => reply({ id: job.id, type: 'words', words: so }));
    reply({ id: job.id, type: 'done', words });
  } catch (err) {
    reply({ id: job.id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
