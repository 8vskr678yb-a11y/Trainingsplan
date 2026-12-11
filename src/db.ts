import Dexie, { type EntityTable } from 'dexie';
import type { WorkoutId } from './data/plan';

export interface SetLog {
  weight?: number;
  reps?: number;
  seconds?: number; // Dauer-Übungen
  done: boolean;
}

export interface Entry {
  exerciseId: string;
  sets: SetLog[];
}

export interface Session {
  id: string;
  date: string; // ISO-Datum (Start)
  finishedAt?: string;
  workoutId: WorkoutId;
  phase?: 1 | 2 | 3;
  entries: Entry[];
}

export interface Settings {
  restSeconds: number;
  weightStep: number;
  vibrate: boolean;
  sound: boolean;
  phaseStart?: string; // ISO-Datum, Beginn Phase 1
  phaseOverride?: 1 | 2 | 3;
  stepByExercise: Record<string, number>;
  lastExport?: string;
  backupSnoozeUntil?: string;
  keepAwake: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  restSeconds: 90,
  weightStep: 2.5,
  vibrate: true,
  sound: true,
  keepAwake: true,
  stepByExercise: {},
};

export const db = new Dexie('gym') as Dexie & {
  sessions: EntityTable<Session, 'id'>;
};

db.version(1).stores({
  sessions: 'id, date, workoutId',
});
