import {
  DEFAULT_EXERCISES,
  DEFAULT_SEASON_END,
  DEFAULT_WEEK,
  DEFAULT_WORKOUTS,
  parseReps,
  type Day,
  type Exercise,
  type Kind,
  type PlanItem,
  type Workout,
  type WorkoutId,
} from '../data/plan';
import { createStore } from './store';

export interface PlanData {
  version: 1;
  /** Alle Übungen, auch solche, die in keinem Workout mehr vorkommen (für den Verlauf). */
  exercises: Record<string, Exercise>;
  workouts: Record<WorkoutId, Workout>;
  week: Day[];
  seasonEnd: string;
}

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export const defaultPlan = (): PlanData =>
  clone({
    version: 1,
    exercises: DEFAULT_EXERCISES,
    workouts: DEFAULT_WORKOUTS,
    week: DEFAULT_WEEK,
    seasonEnd: DEFAULT_SEASON_END,
  });

export const planStore = createStore<PlanData>('gym-plan', defaultPlan());
export const getPlan = planStore.get;
export const usePlan = planStore.use;

export const isCustomPlan = (p: PlanData = getPlan()) => JSON.stringify(p) !== JSON.stringify(defaultPlan());

export function resetPlan() {
  // Übungen, die nur im eigenen Plan existieren, bleiben erhalten (Verlauf)
  const keep = getPlan().exercises;
  const d = defaultPlan();
  planStore.set({ ...d, exercises: { ...keep, ...d.exercises } });
}

export function setPlan(fn: (p: PlanData) => void) {
  planStore.set((p) => {
    const next = clone(p);
    fn(next);
    return next;
  });
}

/** Übungsliste eines Workouts für eine Phase (nur Legday hat Phasen). */
export function itemsFor(workoutId: WorkoutId, phase: 1 | 2 | 3, plan: PlanData = getPlan()) {
  const out: { item: PlanItem; section?: string }[] = [];
  for (const s of plan.workouts[workoutId].sections) {
    if (s.phase && s.phase !== phase) continue;
    for (const item of s.items) {
      if (item.fromPhase && phase < item.fromPhase) continue;
      out.push({ item, section: s.title });
    }
  }
  return out;
}

export const exerciseOf = (id: string, plan: PlanData = getPlan()): Exercise =>
  plan.exercises[id] ?? { id, name: id, kind: 'check' };

/** Neue Übung anlegen oder vorhandene mit gleichem Namen wiederverwenden (Verlauf bleibt verbunden). */
export function ensureExercise(plan: PlanData, name: string, kind: Kind): string {
  const n = name.trim();
  const found = Object.values(plan.exercises).find((e) => e.name.trim().toLowerCase() === n.toLowerCase());
  if (found) {
    found.kind = kind;
    return found.id;
  }
  const base =
    n
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'uebung';
  let id = base;
  for (let i = 2; plan.exercises[id]; i++) id = `${base}-${i}`;
  plan.exercises[id] = { id, name: n, kind };
  return id;
}

export const withReps = (item: PlanItem): PlanItem => {
  const r = parseReps(item.repsLabel);
  const out = { ...item, ...r };
  if (out.repsMin == null) delete out.repsMin;
  if (out.repsMax == null) delete out.repsMax;
  return out;
};

/** Prüft eine Plan-Struktur aus einer Sicherung grob. */
export function isPlanData(p: unknown): p is PlanData {
  const x = p as PlanData;
  return (
    !!x &&
    typeof x.exercises === 'object' &&
    !!x.workouts?.upper &&
    !!x.workouts?.legs &&
    !!x.workouts?.knee &&
    Array.isArray(x.week) &&
    x.week.length === 7 &&
    typeof x.seasonEnd === 'string'
  );
}
