/** The installed game: runs the real service worker against a pretend browser, network and store. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { filesIn, workerFor } from '../pwa/offlineCopy.ts';

const HOME = 'https://games.example.com/Gatecrasher/';
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gatecrasher-'));
  for (const folder of ['assets', 'pictures']) mkdirSync(join(dir, folder));
  for (const file of ['index.html', 'sw.js', 'assets/index-1.js', 'pictures/share.jpg', 'maskable-512.png']) writeFileSync(join(dir, file), file);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function browser() {
  const stores = new Map<string, Map<string, string>>();
  const net = { online: true };
  const caches = {
    async open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        async addAll(requests: { url: string }[]) {
          if (!net.online) throw new Error('offline');
          for (const { url } of requests) store.set(url, `copy of ${url}`);
        },
        match: async (url: string) => store.get(url),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };

  function start() {
    const handlers: Record<string, (event: unknown) => void> = {};
    let skipped = false;
    const self = {
      registration: { scope: HOME },
      clients: { claim: async () => {} },
      skipWaiting: () => (skipped = true),
      addEventListener: (type: string, handler: (event: unknown) => void) => (handlers[type] = handler),
    };
    class Request {
      url: string;
      constructor(url: string) {
        this.url = url;
      }
    }
    const fetch = async ({ url }: { url: string }) => {
      if (!net.online) throw new Error('offline');
      return `network ${url}`;
    };
    runInNewContext(workerFor(filesIn(dir)), { self, caches, URL, Request, fetch });
    const wait = async (type: string) => {
      let done: Promise<unknown> | undefined;
      handlers[type]({ waitUntil: (work: Promise<unknown>) => (done = work) });
      await done;
    };
    return {
      install: () => wait('install'),
      activate: () => wait('activate'),
      say: (data: string) => handlers.message({ data }),
      skipped: () => skipped,
      /** What the page gets, or `undefined` when the worker leaves the request to the browser. */
      async get(url: string, method = 'GET') {
        let reply: Promise<unknown> | undefined;
        const later: Promise<unknown>[] = [];
        handlers.fetch({
          request: { url, method },
          respondWith: (answer: Promise<unknown>) => (reply = answer),
          waitUntil: (work: Promise<unknown>) => later.push(work),
        });
        const result = await reply;
        await Promise.all(later);
        return result;
      },
    };
  }
  return { stores, net, start };
}

describe('the list of files', () => {
  it('has the whole build except the worker, and pictures that nobody needs for playing', () => {
    expect(filesIn(dir).map((file) => file.url)).toEqual(['assets/index-1.js', './']);
  });

  it('gives a changed build a new version, and an unchanged one the same', () => {
    const before = workerFor(filesIn(dir));
    expect(workerFor(filesIn(dir))).toBe(before);
    writeFileSync(join(dir, 'index.html'), 'changed');
    expect(workerFor(filesIn(dir))).not.toBe(before);
  });
});

describe('the service worker', () => {
  it('plays offline once installed', async () => {
    const { net, start } = browser();
    const worker = start();
    await worker.install();
    net.online = false;
    expect(await worker.get(HOME)).toBe(`copy of ${HOME}`);
    expect(await worker.get(`${HOME}index.html?from=home`)).toBe(`copy of ${HOME}`);
    expect(await worker.get(`${HOME}assets/index-1.js`)).toBe(`copy of ${HOME}assets/index-1.js`);
  });

  it('leaves everything that is not a file of the game alone', async () => {
    const worker = browser().start();
    await worker.install();
    expect(await worker.get('https://games.example.com/Warstory/')).toBeUndefined();
    expect(await worker.get(`${HOME}other.json`)).toBeUndefined();
    expect(await worker.get(HOME, 'POST')).toBeUndefined();
  });

  it('clears away its own old copies and never those of other games', async () => {
    const { stores, start } = browser();
    for (const name of ['gatecrasher-old', 'warstory-1', 'wow-v4.5.2']) stores.set(name, new Map());
    const worker = start();
    await worker.install();
    await worker.activate();
    const names = [...stores.keys()];
    expect(names).toEqual(['warstory-1', 'wow-v4.5.2', expect.stringMatching(/^gatecrasher-[0-9a-f]{12}$/)]);
  });

  it('puts its copy back after another game deletes it', async () => {
    const { stores, net, start } = browser();
    const worker = start();
    await worker.install();
    stores.clear();
    expect(await worker.get(HOME)).toBe(`network ${HOME}`);
    net.online = false;
    expect(await worker.get(HOME)).toBe(`copy of ${HOME}`);
    expect(await worker.get(`${HOME}assets/index-1.js`)).toBe(`copy of ${HOME}assets/index-1.js`);
  });

  it('takes over only when told to', async () => {
    const worker = browser().start();
    await worker.install();
    expect(worker.skipped()).toBe(false);
    worker.say('hello');
    expect(worker.skipped()).toBe(false);
    worker.say('update');
    expect(worker.skipped()).toBe(true);
  });
});
