import type { Kind, PlanItem, WorkoutId } from '../data/plan';
import { db, type Entry, type Session } from '../db';
import { historyFor, initialSets } from './progress';
import { getPlan, itemsFor } from './plan';
import { createStore } from './store';

export interface ActiveWorkout {
  id: string;
  workoutId: WorkoutId;
  phase: 1 | 2 | 3;
  startedAt: string;
  index: number; // aktuelle Übung
  /** Kopie der Übungen beim Start: Planänderungen wirken erst beim nächsten Training. */
  items: { item: PlanItem; section?: string; name: string; kind?: Kind }[];
  entries: Entry[]; // parallel zu items
  restEndsAt?: number; // Timestamp in ms
  restTotal?: number;
}

/** Laufendes Training überlebt Reload / App-Wechsel. */
export const activeStore = createStore<ActiveWorkout | null>('gym-active', null);
{
  // Ältere gespeicherte Trainings ohne Übungskopie ergänzen
  const a = activeStore.get();
  if (a && !a.items) {
    const plan = getPlan();
    const items = itemsFor(a.workoutId, a.phase, plan).map((x) => ({ ...x, name: plan.exercises[x.item.exerciseId]?.name ?? x.item.exerciseId, kind: plan.exercises[x.item.exerciseId]?.kind }));
    if (items.length === a.entries.length) activeStore.set({ ...a, items });
    else activeStore.set(null);
  }
}
export const useActive = activeStore.use;

export async function startWorkout(workoutId: WorkoutId, phase: 1 | 2 | 3) {
  const sessions = await db.sessions.toArray();
  const plan = getPlan();
  const items = itemsFor(workoutId, phase, plan).map((x) => ({ ...x, name: plan.exercises[x.item.exerciseId]?.name ?? x.item.exerciseId, kind: plan.exercises[x.item.exerciseId]?.kind }));
  const entries = items.map(({ item }) => ({
    exerciseId: item.exerciseId,
    sets: initialSets(item, historyFor(sessions, item.exerciseId)[0]),
  }));
  activeStore.set({
    id: crypto.randomUUID?.() ?? String(Date.now()),
    workoutId,
    phase,
    startedAt: new Date().toISOString(),
    index: 0,
    items,
    entries,
  });
}

export const patchActive = (fn: (a: ActiveWorkout) => ActiveWorkout) =>
  activeStore.set((a) => (a ? fn(a) : a));

export async function finishWorkout() {
  const a = activeStore.get();
  if (!a) return;
  const session: Session = {
    id: a.id,
    date: a.startedAt,
    finishedAt: new Date().toISOString(),
    workoutId: a.workoutId,
    phase: a.workoutId === 'legs' ? a.phase : undefined,
    // Nur Übungen mit mindestens einem erledigten Satz; nur erledigte Sätze
    entries: a.entries
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
      .filter((e) => e.sets.length > 0),
  };
  if (session.entries.length) await db.sessions.put(session);
  activeStore.set(null);
}

export const discardWorkout = () => activeStore.set(null);
