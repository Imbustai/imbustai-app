'use client';

import type { Ink } from '@imbustai/letters/pen';
import type { PenReply, PenRequest } from './pen.worker';

// A few pen workers for the hands and pens on the Story page: a preview and a gallery of hands
// write side by side. A block already written is served from memory.

interface Job {
  id: number;
  urgent: boolean;
  request: PenRequest;
  onWords?: (words: Ink[]) => void;
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

export interface Writing {
  done: Promise<Ink[]>;
  /** Drop it if it has not started; a started one finishes, unheard. */
  cancel(): void;
}

class PenPool {
  private idle: Worker[] = [];
  private busy = new Map<Worker, Job>();
  private queue: Job[] = [];
  private cache = new Map<string, Ink[]>();
  private next = 1;
  private writersList: Promise<string[]> | null = null;

  constructor(size: number) {
    for (let i = 0; i < size; i++) {
      const worker = new Worker(new URL('./pen.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<PenReply>) => this.answer(worker, event.data);
      worker.onerror = (event) => this.fail(worker, event.message || 'the pen worker did not start');
      this.idle.push(worker);
    }
  }

  private answer(worker: Worker, reply: PenReply) {
    const job = this.busy.get(worker);
    if (!job || job.id !== reply.id) return;
    if (reply.type === 'words') {
      job.onWords?.(reply.words);
      return;
    }
    this.busy.delete(worker);
    this.idle.push(worker);
    if (reply.type === 'error') {
      console.error(`[pen] ${reply.message}`);
      job.reject(new Error(reply.message));
    }
    else job.resolve(reply.type === 'writers' ? reply.writers : reply.words);
    this.pump();
  }

  private fail(worker: Worker, message: string) {
    console.error(`[pen] ${message}`);
    const job = this.busy.get(worker);
    this.busy.delete(worker);
    job?.reject(new Error(message));
  }

  private pump() {
    while (this.idle.length && this.queue.length) {
      const worker = this.idle.shift()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.request);
    }
  }

  private submit<T>(request: Without<PenRequest>, urgent: boolean, onWords?: (words: Ink[]) => void) {
    const id = this.next++;
    let job!: Job;
    const done = new Promise<T>((resolve, reject) => {
      job = { id, urgent, request: { ...request, id } as PenRequest, onWords, resolve: resolve as (v: unknown) => void, reject };
    });
    // Urgent jobs (a preview) go before the gallery's, in the order they came.
    const at = urgent ? this.queue.findIndex((j) => !j.urgent) : -1;
    this.queue.splice(at < 0 ? this.queue.length : at, 0, job);
    this.pump();
    return { done, job };
  }

  writers(): Promise<string[]> {
    this.writersList ??= this.submit<string[]>({ type: 'writers' }, true).done;
    return this.writersList;
  }

  write(writer: string, text: string, opts: { urgent?: boolean; onWords?: (words: Ink[]) => void } = {}): Writing {
    const key = `${writer}\u0000${text}`;
    const cached = this.cache.get(key);
    if (cached) return { done: Promise.resolve(cached), cancel: () => {} };
    const { done, job } = this.submit<Ink[]>({ type: 'write', writer, text }, !!opts.urgent, opts.onWords);
    void done.then((words) => this.cache.set(key, words)).catch(() => {});
    return {
      done,
      cancel: () => {
        const at = this.queue.indexOf(job);
        if (at >= 0) {
          this.queue.splice(at, 1);
          job.reject(new Error('cancelled'));
        } else job.onWords = undefined;
      },
    };
  }
}

let pool: PenPool | null = null;

/** The page's pen workers, started on first use. */
export function penPool(): PenPool {
  pool ??= new PenPool(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
  return pool;
}
