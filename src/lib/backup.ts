import { db, type Session, type Settings } from '../db';
import { getPlan, isPlanData, planStore, type PlanData } from './plan';
import { settingsStore, updateSettings } from './store';

export interface Backup {
  app: 'training';
  version: 1;
  exportedAt: string;
  sessions: Session[];
  settings: Settings;
  plan?: PlanData;
}

export async function makeBackup(): Promise<Backup> {
  return {
    app: 'training',
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions: await db.sessions.orderBy('date').toArray(),
    settings: settingsStore.get(),
    plan: getPlan(),
  };
}

/** Export: auf dem iPhone über das Teilen-Menü (In Dateien sichern, AirDrop …), sonst Download. */
export async function exportBackup() {
  const data = await makeBackup();
  const name = `training-backup-${data.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });

  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Training Backup' });
      updateSettings({ lastExport: data.exportedAt });
      return 'shared' as const;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled' as const;
      // sonst Download versuchen
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  updateSettings({ lastExport: data.exportedAt });
  return 'downloaded' as const;
}

/** Datei lesen und prüfen. Wirft einen Fehler mit verständlicher Meldung. */
export async function readBackup(file: File): Promise<Backup> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  const b = raw as Partial<Backup>;
  if (b?.app !== 'training' || !Array.isArray(b.sessions)) {
    throw new Error('Das ist keine Sicherung dieser App.');
  }
  const ok = b.sessions.every(
    (s) => s && typeof s.id === 'string' && typeof s.date === 'string' && typeof s.workoutId === 'string' && Array.isArray(s.entries),
  );
  if (!ok) throw new Error('Die Sicherung enthält fehlerhafte Einträge.');
  if (b.plan !== undefined && !isPlanData(b.plan)) throw new Error('Der Trainingsplan in der Sicherung ist fehlerhaft.');
  return b as Backup;
}

export async function applyBackup(b: Backup, mode: 'merge' | 'replace') {
  await db.transaction('rw', db.sessions, async () => {
    if (mode === 'replace') await db.sessions.clear();
    await db.sessions.bulkPut(b.sessions);
  });
  if (mode === 'replace') {
    if (b.settings) settingsStore.set((s) => ({ ...s, ...b.settings }));
    if (b.plan) planStore.set(b.plan);
  } else if (b.plan) {
    // Zusammenführen: eigener Plan bleibt, unbekannte Übungen (für den Verlauf) kommen dazu
    const cur = getPlan();
    planStore.set({ ...cur, exercises: { ...b.plan.exercises, ...cur.exercises } });
  }
}
