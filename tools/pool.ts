/** Does many jobs at once, on several cores of the processor. */
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { parentPort, Worker, workerData } from 'node:worker_threads';

/** Tells a worker of ours from any other, such as those of the test runner. */
const OURS = 'gatecrasher job';

/**
 * Has the file at `url`, which calls `work`, do every job. The results are in the same order as the jobs. Slow jobs go
 * first, so that no core is left with one of them at the end. Leaves two cores free for everything else on the computer.
 */
export async function doAll<Job, Result>(url: string, jobs: Job[], isSlow: (job: Job) => boolean = () => false): Promise<Result[]> {
  const results: Result[] = [];
  const order = jobs.map((_, i) => i).sort((a, b) => Number(isSlow(jobs[b])) - Number(isSlow(jobs[a])));
  const workers = Math.min(jobs.length, Math.max(1, Math.min(12, availableParallelism() - 2)));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      const worker = new Worker(new URL(url), { workerData: OURS });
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

/** What a worker does with each job. Does nothing when the file is only imported. */
export function work<Job, Result>(todo: (job: Job) => Result): void {
  if (workerData === OURS) parentPort?.on('message', (job: Job) => parentPort!.postMessage(todo(job)));
}
