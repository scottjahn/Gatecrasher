/** Things kept in the browser. Scott's other games share this storage, so every name gets the same beginning. */
const PREFIX = 'gatecrasher.';

export function load(name: string): string | null {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    // Some browsers refuse in private windows. The game then starts afresh each time.
    return null;
  }
}

export function save(name: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch {
    // As above, or the storage is full.
  }
}

/** Calls `changed` when another window of the game has written something under this name. */
export function whenChanged(name: string, changed: () => void): void {
  globalThis.addEventListener?.('storage', (event) => {
    if (event.key === PREFIX + name) changed();
  });
}
