import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Download, Play, Settings2, TrendingUp, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sheet } from '../components/Sheet';
import type { DayType, WorkoutId } from '../data/plan';
import { exerciseOf, getPlan, itemsFor, usePlan } from '../lib/plan';
import { db } from '../db';
import { startWorkout } from '../lib/active';
import { exportBackup } from '../lib/backup';
import { unlockAudio } from '../lib/alarm';
import { fmtKg, historyFor, initialSets, phaseFor, shouldIncrease, todayIso } from '../lib/progress';
import { updateSettings, useSettings } from '../lib/store';
import { WEEKDAY_LONG, dayFor, lastSessionOf, nextGym, sameLocalDay, weekdayIndex } from '../lib/week';

export const TYPE_META: Record<DayType, { label: string; color: string }> = {
  gym: { label: 'Gym', color: 'var(--acc)' },
  vb: { label: 'Volleyball', color: 'var(--vb)' },
  game: { label: 'Spiel', color: 'var(--game)' },
  rest: { label: 'Erholung', color: 'var(--mut)' },
};

export function Today({ onSettings }: { onSettings: () => void }) {
  const plan = usePlan();
  const settings = useSettings();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const [picker, setPicker] = useState(false);

  const now = new Date();
  const today = dayFor(now);
  const wd = weekdayIndex(now);
  const { phase, week } = phaseFor(settings, now);
  const next = today.type === 'gym' ? null : nextGym(now);

  const start = (id: WorkoutId) => {
    unlockAudio();
    if (id === 'legs' && !settings.phaseStart) updateSettings({ phaseStart: todayIso() });
    void startWorkout(id, phase);
  };

  const workoutId = today.workoutId;
  const doneToday = workoutId ? sessions.find((s) => s.workoutId === workoutId && sameLocalDay(s.date, now)) : undefined;
  const meta = TYPE_META[today.type];

  return (
    <div className="flex h-full flex-col">
      <main className="pt-safe min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {/* Datum + Wochenstreifen */}
        <div className="mt-1 flex items-center justify-between">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-mut">
            {WEEKDAY_LONG[wd]} · {now.toLocaleDateString('de-CH', { day: 'numeric', month: 'long' })}
          </div>
          <button
            type="button"
            aria-label="Einstellungen"
            onClick={onSettings}
            className="-mr-2 grid h-12 w-12 place-items-center rounded-xl text-mut active:bg-surface"
          >
            <Settings2 size={22} strokeWidth={2.25} />
          </button>
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1.5" aria-label="Diese Woche">
          {plan.week.map((_, i) => {
            const d = new Date(now);
            d.setDate(now.getDate() + (i - wd));
            const day = dayFor(d);
            const isToday = i === wd;
            return (
              <div
                key={i}
                className={`flex flex-col items-center gap-1.5 rounded-xl py-2 ${isToday ? 'bg-surface-2' : ''}`}
              >
                <span className={`text-[11px] font-bold ${isToday ? 'text-ink' : 'text-mut'}`}>{day.short}</span>
                {sessions.some((s) => sameLocalDay(s.date, d)) ? (
                  <Check size={14} strokeWidth={3.5} className="-my-1 text-acc" aria-label="trainiert" />
                ) : (
                  <span
                    className="h-1.5 w-5 rounded-full"
                    style={{ background: TYPE_META[day.type].color, opacity: day.type === 'rest' ? 0.35 : 1 }}
                  />
                )}
              </div>
            );
          })}
        </div>

        <BackupReminder count={sessions.length} lastExport={settings.lastExport} snoozeUntil={settings.backupSnoozeUntil} />

        {/* Hauptblock */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-6"
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em]"
            style={{ color: meta.color, background: `color-mix(in srgb, ${meta.color} 14%, transparent)` }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />
            {meta.label}
          </span>
          <h1 className="num mt-2 text-[64px] uppercase">{workoutId ? plan.workouts[workoutId].name : today.label}</h1>

          {workoutId ? (
            <WorkoutInfo workoutId={workoutId} phase={phase} week={week} sessions={sessions} doneSets={doneToday?.entries.reduce((n, e) => n + e.sets.length, 0)} />
          ) : (
            <OffDay type={today.type} next={next} />
          )}
        </motion.section>
      </main>

      {/* Daumenzone */}
      <div className="relative shrink-0 px-4 pb-3 pt-2">
        <div className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-bg to-transparent" />
        {workoutId && !doneToday ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => start(workoutId)}
            className="flex h-[76px] w-full items-center justify-center gap-3 rounded-2xl bg-acc text-[22px] font-extrabold text-acc-ink"
          >
            <Play size={26} strokeWidth={3} fill="currentColor" />
            {plan.workouts[workoutId].name} starten
          </motion.button>
        ) : (
          <button
            type="button"
            onClick={() => setPicker(true)}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-surface text-lg font-bold active:scale-[0.98] transition-transform"
          >
            {doneToday ? 'Weiteres Training starten' : 'Trotzdem trainieren'}
            <ChevronRight size={22} strokeWidth={2.75} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {picker && (
          <Sheet key="picker" onClose={() => setPicker(false)}>
            <h2 className="mb-4 text-xl font-extrabold">Training wählen</h2>
            <div className="grid gap-2">
              {(['legs', 'upper', 'knee'] as WorkoutId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => start(id)}
                  className="flex h-[72px] items-center gap-3 rounded-2xl bg-surface-2 px-5 text-left active:scale-[0.98] transition-transform"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-extrabold">{plan.workouts[id].name}</div>
                    <div className="text-sm font-semibold text-mut">
                      {itemsFor(id, phase).length} Übungen{id === 'legs' ? ` · Phase ${phase}` : ''}
                    </div>
                  </div>
                  <Play size={22} strokeWidth={2.75} />
                </button>
              ))}
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function WorkoutInfo({
  workoutId,
  phase,
  week,
  sessions,
  doneSets,
}: {
  workoutId: WorkoutId;
  phase: 1 | 2 | 3;
  week: number | null;
  sessions: import('../db').Session[];
  doneSets?: number;
}) {
  const plan = getPlan();
  const items = useMemo(() => itemsFor(workoutId, phase, plan), [workoutId, phase, plan]);
  const last = lastSessionOf(sessions, workoutId);
  const totalSets = items.reduce((n, i) => n + i.item.sets, 0);

  const rows = useMemo(
    () =>
      items.map(({ item, section }) => {
        const h = historyFor(sessions, item.exerciseId);
        const first = initialSets(item, h[0])[0];
        const lastMax = h[0] ? Math.max(...h[0].entry.sets.map((x) => x.weight ?? 0)) : 0;
        // Hinweis nur, solange noch nicht erhöht wurde
        return { item, section, weight: first.weight, up: shouldIncrease(item, h) && (first.weight ?? 0) <= lastMax };
      }),
    [items, sessions],
  );
  const ups = rows.filter((r) => r.up).length;

  const sub = [
    `${items.length} Übungen`,
    `${totalSets} Sätze`,
    workoutId === 'legs' ? `Phase ${phase}${week ? ` · Woche ${week}` : ''}` : null,
  ].filter(Boolean);

  let lastSection: string | undefined;

  return (
    <>
      <div className="mt-2 text-[15px] font-semibold text-mut">{sub.join(' · ')}</div>
      {last && (
        <div className="text-[13px] font-medium text-mut">
          Zuletzt {new Date(last.date).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })}
        </div>
      )}

      {doneSets != null && (
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mt-4 flex items-center gap-3 rounded-2xl bg-acc px-4 py-3 text-acc-ink"
        >
          <Check size={26} strokeWidth={3.25} />
          <div className="font-extrabold">Heute erledigt · {doneSets} {doneSets === 1 ? 'Satz' : 'Sätze'}</div>
        </motion.div>
      )}

      {ups > 0 && doneSets == null && (
        <div className="mt-4 flex items-center gap-2 text-sm font-bold text-acc">
          <TrendingUp size={18} strokeWidth={2.75} />
          {ups === 1 ? '1 Übung bereit für mehr Gewicht' : `${ups} Übungen bereit für mehr Gewicht`}
        </div>
      )}

      <ol className="mt-4">
        {rows.map(({ item, section, weight, up }, i) => {
          const ex = exerciseOf(item.exerciseId);
          const showSection = section && section !== lastSection;
          lastSection = section;
          const hasWeight = ex.kind === 'weight' || ex.kind === 'weightOnly';
          return (
            <li key={i}>
              {showSection && (
                <div className="mb-1 mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-mut first:mt-0">
                  {section}
                </div>
              )}
              <div className="flex items-center gap-3 border-b border-line/70 py-2.5">
                <span className="num w-6 shrink-0 text-[20px] text-mut">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold">
                    {ex.name}
                    {up && <TrendingUp size={15} strokeWidth={3} className="ml-1.5 inline -translate-y-px text-acc" />}
                  </div>
                  <div className="truncate text-[13px] font-medium text-mut">
                    {item.sets} × {item.repsLabel}
                    {item.note ? ` · ${item.note}` : ''}
                  </div>
                </div>
                {hasWeight && weight ? (
                  <div className="shrink-0 text-right">
                    <span className="num text-[28px]">{fmtKg(weight)}</span>
                    <span className="ml-0.5 text-xs font-bold text-mut">kg</span>
                  </div>
                ) : item.weightLabel ? (
                  <span className="shrink-0 text-[13px] font-semibold text-mut">{item.weightLabel}</span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function OffDay({ type, next }: { type: DayType; next: ReturnType<typeof nextGym> }) {
  const plan = getPlan();
  const text: Record<DayType, string> = {
    vb: 'Volleyball-Training, kein Gym.',
    game: 'Spieltag, kein Gym.',
    rest: 'Erholungstag.',
    gym: '',
  };
  return (
    <>
      <div className="mt-2 text-[15px] font-semibold text-mut">{text[type]}</div>
      {next?.day.workoutId && (
        <div className="mt-6 rounded-2xl bg-surface p-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-mut">
            Nächstes Gym · {next.inDays === 1 ? 'morgen' : `in ${next.inDays} Tagen`}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-3">
            <span className="num text-[34px] uppercase">{plan.workouts[next.day.workoutId].name}</span>
            <span className="text-sm font-bold text-mut">{WEEKDAY_LONG[weekdayIndex(next.date)]}</span>
          </div>
        </div>
      )}
    </>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Hinweis, wenn länger als 14 Tage nicht gesichert wurde (Safari kann Daten von Web-Apps löschen). */
function BackupReminder({ count, lastExport, snoozeUntil }: { count: number; lastExport?: string; snoozeUntil?: string }) {
  const now = Date.now();
  const since = lastExport ? Math.floor((now - new Date(lastExport).getTime()) / DAY_MS) : null;
  const due = count > 0 && (since == null || since >= 14) && !(snoozeUntil && new Date(snoozeUntil).getTime() > now);
  if (!due) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-surface py-2 pl-3 pr-1"
    >
      <Download size={20} className="shrink-0 text-acc" strokeWidth={2.5} />
      <div className="min-w-0 flex-1 text-[13px] leading-tight">
        <div className="font-extrabold">{since == null ? 'Noch nie gesichert' : `Letzte Sicherung vor ${since} Tagen`}</div>
        <div className="text-mut">
          {count} {count === 1 ? 'Training' : 'Trainings'} nur auf diesem Gerät
        </div>
      </div>
      <button
        type="button"
        onClick={() => void exportBackup()}
        className="h-11 shrink-0 rounded-xl bg-acc px-3 text-[14px] font-extrabold text-acc-ink active:scale-95"
      >
        Sichern
      </button>
      <button
        type="button"
        aria-label="Später erinnern"
        onClick={() => updateSettings({ backupSnoozeUntil: new Date(now + 3 * DAY_MS).toISOString() })}
        className="grid h-11 w-10 shrink-0 place-items-center rounded-xl text-mut active:bg-surface-2"
      >
        <X size={20} />
      </button>
    </motion.div>
  );
}
