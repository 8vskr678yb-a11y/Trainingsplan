import { useEffect } from 'react';

/** Hält den Bildschirm an, solange `enabled` gilt (iOS ab 16.4, als Homescreen-App ab 18.4 zuverlässig). */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } })
      .wakeLock;
    if (!enabled || !wl) return;
    let lock: { release: () => Promise<void> } | null = null;
    let stopped = false;
    const request = async () => {
      try {
        const l = await wl.request('screen');
        if (stopped) void l.release();
        else lock = l;
      } catch {
        /* z.B. Energiesparmodus */
      }
    };
    void request();
    // Nach App-Wechsel wird die Sperre vom System aufgehoben → neu anfordern
    const onVis = () => document.visibilityState === 'visible' && void request();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => {});
    };
  }, [enabled]);
}
