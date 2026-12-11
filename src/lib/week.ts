import type { Day } from '../data/plan';
import { getPlan } from './plan';
import type { Session } from '../db';

/** 0 = Montag */
export const weekdayIndex = (d = new Date()) => (d.getDay() + 6) % 7;

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Tagesprogramm für ein Datum (Spiele nur bis Saisonende). */
export function dayFor(d = new Date()): Day {
  const plan = getPlan();
  const day = plan.week[weekdayIndex(d)];
  if (day.type === 'game' && localIso(d) > plan.seasonEnd) return { ...day, type: 'rest', label: 'Kein Spiel' };
  return day;
}

/** Nächster Gym-Tag nach heute. */
export function nextGym(from = new Date()) {
  for (let i = 1; i <= 7; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const day = dayFor(d);
    if (day.type === 'gym') return { date: d, day, inDays: i };
  }
  return null;
}

export const sameLocalDay = (iso: string, d = new Date()) => localIso(new Date(iso)) === localIso(d);

export const lastSessionOf = (sessions: Session[], workoutId: string) =>
  sessions
    .filter((s) => s.workoutId === workoutId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

export const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
