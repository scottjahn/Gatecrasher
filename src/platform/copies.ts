/** Copies of the save as files, to move it to another device or keep it safe. */

/** Hands the player a file with this text. */
export function handOver(text: string, name: string, type = 'application/json'): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** No save is anywhere near this big, so anything else can be turned down unread. */
const MOST_BYTES = 1_000_000;

/** Lets the player pick a file, and gives its text. Gives nothing if they change their mind. */
export function pickText(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const [file] = input.files ?? [];
      if (!file) resolve(null);
      else if (file.size > MOST_BYTES) resolve('');
      else file.text().then(resolve, () => resolve(''));
    });
    input.click();
  });
}
