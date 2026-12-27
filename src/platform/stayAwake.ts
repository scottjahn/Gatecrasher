/** Keeps the screen on while nobody touches it. Returns a function that lets it sleep again. */
export function stayAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let wanted = true;
  const ask = async () => {
    if (!wanted || document.hidden || !('wakeLock' in navigator)) return;
    try {
      const given = await navigator.wakeLock.request('screen');
      if (wanted) lock = given;
      else void given.release();
    } catch {
      // Refused, for example when the battery is low. The test then only runs until the screen goes dark.
    }
  };
  // The browser takes the lock away when the game is out of sight.
  document.addEventListener('visibilitychange', ask);
  void ask();
  return () => {
    wanted = false;
    document.removeEventListener('visibilitychange', ask);
    void lock?.release();
  };
}
