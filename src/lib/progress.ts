import { parseSeconds, type PlanItem } from '../data/plan';
import { exerciseOf } from './plan';
import type { Entry, Session, SetLog, Settings } from '../db';

const DAY = 24 * 60 * 60 * 1000;

/** Letzte Einträge einer Übung (neueste zuerst), nur mit mindestens einem erledigten Satz. */
export function historyFor(sessions: Session[], exerciseId: string): { date: string; entry: Entry }[] {
  return sessions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((s) =>
      s.entries
        .filter((e) => e.exerciseId === exerciseId && e.sets.some((x) => x.done))
        .map((entry) => ({ date: s.date, entry })),
    );
}

/** Startwerte für die Sätze: letzte Einheit, sonst Plan. Ein im Plan später geändertes Gewicht hat Vorrang. */
export function initialSets(item: PlanItem, lastH?: { date: string; entry: Entry }): SetLog[] {
  const last = lastH?.entry;
  const planWins = item.weightSetAt != null && (!lastH || item.weightSetAt > lastH.date);
  const kind = exerciseOf(item.exerciseId).kind;
  const hasWeight = kind === 'weight' || kind === 'weightOnly';
  const hasReps = kind === 'weight' || kind === 'reps';
  const isTime = kind === 'time';
  const planSec = parseSeconds(item.repsLabel)?.min ?? 30;
  const lastDone = last?.sets.filter((s) => s.done) ?? [];
  return Array.from({ length: item.sets }, (_, i) => {
    const prev = lastDone[i] ?? lastDone[lastDone.length - 1];
    return {
      done: false,
      weight: hasWeight ? (planWins ? (item.weight ?? 0) : (prev?.weight ?? item.weight ?? 0)) : undefined,
      reps: hasReps ? (prev?.reps ?? item.repsMin ?? 10) : undefined,
      seconds: isTime ? (prev?.seconds ?? planSec) : undefined,
    };
  });
}

/** Alle Sätze mit mindestens repsMax geschafft? */
function hitTop(item: PlanItem, entry: Entry) {
  const done = entry.sets.filter((s) => s.done);
  return done.length >= item.sets && done.every((s) => (s.reps ?? 0) >= (item.repsMax ?? Infinity));
}

/** 2 Einheiten in Folge alle Wiederholungen (oberes Ende) geschafft → Gewicht erhöhen? */
export function shouldIncrease(item: PlanItem, history: { entry: Entry }[]) {
  if (exerciseOf(item.exerciseId).kind !== 'weight' || item.repsMax == null) return false;
  if (history.length < 2) return false;
  const [a, b] = history;
  // Nur wenn seither nicht schon erhöht wurde
  const wA = Math.max(...a.entry.sets.filter((s) => s.done).map((s) => s.weight ?? 0));
  const wB = Math.max(...b.entry.sets.filter((s) => s.done).map((s) => s.weight ?? 0));
  return hitTop(item, a.entry) && hitTop(item, b.entry) && wA <= wB;
}

/** Phase 1: Woche 1–3, Phase 2: Woche 4–7, Phase 3: ab Woche 8. */
export function phaseFor(settings: Settings, now = new Date()): { phase: 1 | 2 | 3; week: number | null } {
  if (!settings.phaseStart) return { phase: settings.phaseOverride ?? 1, week: null };
  const start = new Date(settings.phaseStart + 'T00:00:00');
  const week = Math.max(1, Math.floor((now.getTime() - start.getTime()) / (7 * DAY)) + 1);
  const auto: 1 | 2 | 3 = week <= 3 ? 1 : week <= 7 ? 2 : 3;
  return { phase: settings.phaseOverride ?? auto, week };
}

export const fmtKg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' });
