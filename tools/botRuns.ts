/** Plays many runs at once, on several cores of the processor. */
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { parentPort, Worker, workerData } from 'node:worker_threads';
import type { Level } from '../src/sim/level.ts';
import { play, PLAYERS, type PlayerName, type Result } from './bots.ts';

export interface Job {
  level: Level;
  player: PlayerName;
  seed: number;
}

/** Tells a worker of ours from any other, such as those of the test runner. */
const PLAYS = 'plays runs';

/** The results are in the same order as the jobs. Leaves two cores free for everything else on the computer. */
export async function playAll(jobs: Job[]): Promise<Result[]> {
  const results: Result[] = [];
  // The slow player's runs go first, so that no core is left with one of them at the end.
  const order = jobs.map((_, i) => i).sort((a, b) => Number(jobs[b].player === 'best') - Number(jobs[a].player === 'best'));
  const workers = Math.min(jobs.length, Math.max(1, Math.min(12, availableParallelism() - 2)));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: PLAYS });
      try {
        for (let i = order.shift(); i !== undefined; i = order.shift()) {
          worker.postMessage(jobs[i]);
          // Fails if the worker stops with an error.
          [results[i]] = await once(worker, 'message');
        }
      } finally {
        await worker.terminate();
      }
    }),
  );
  return results;
}

if (workerData === PLAYS) {
  parentPort?.on('message', ({ level, player, seed }: Job) => parentPort!.postMessage(play(level, seed, PLAYERS[player](seed))));
}
