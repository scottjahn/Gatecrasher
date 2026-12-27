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
