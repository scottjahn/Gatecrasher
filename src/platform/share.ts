/** Hands a line of text to whatever the player shares with, or puts it on the clipboard. Says which of the two it was. */
export async function share(text: string): Promise<'shared' | 'copied' | 'failed'> {
  const url = location.href.split('#')[0];
  // On computers the clipboard is quicker than the share window.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text, url });
      return 'shared';
    } catch (error) {
      // The player closed it again.
      if (error instanceof DOMException && error.name === 'AbortError') return 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
