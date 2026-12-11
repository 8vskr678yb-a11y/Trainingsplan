import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Flag, Play, TrendingUp, Undo2, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { ExerciseTimer } from '../components/ExerciseTimer';
import { RestTimer } from '../components/RestTimer';
import { Sheet, sheetBtn } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { exerciseOf, usePlan } from '../lib/plan';
import { db, type SetLog } from '../db';
import { discardWorkout, finishWorkout, patchActive, type ActiveWorkout } from '../lib/active';
import { tick, unlockAudio } from '../lib/alarm';
import { fmtDate, fmtKg, historyFor, shouldIncrease } from '../lib/progress';
import { updateSettings, useSettings } from '../lib/store';
import { useWakeLock } from '../lib/wakeLock';
import { parseSeconds } from '../data/plan';

const STEPS = [1, 2.5, 5];

export function Workout({ active }: { active: ActiveWorkout }) {
  const settings = useSettings();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const plan = usePlan();
  const workout = plan.workouts[active.workoutId];
  const items = active.items;

  const idx = Math.min(active.index, items.length - 1);
  const { item, section, name, kind } = items[idx];
  // Name und Art aus der Kopie beim Start (Planänderungen wirken erst beim nächsten Training)
  const exercise = { ...exerciseOf(item.exerciseId, plan), name, ...(kind ? { kind } : {}) };
  const entry = active.entries[idx];
  const sets = entry.sets;

  const [dir, setDir] = useState<1 | -1>(1);
  const [selected, setSelected] = useState<number>(() => firstOpen(sets));
  const [sheet, setSheet] = useState<'exit' | 'summary' | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  useWakeLock(settings.keepAwake);

  const history = useMemo(() => historyFor(sessions, item.exerciseId), [sessions, item.exerciseId]);
  const last = history[0];
  const lastMax = last ? Math.max(...last.entry.sets.map((s) => s.weight ?? 0)) : 0;

  const hasWeight = exercise.kind === 'weight' || exercise.kind === 'weightOnly';
  const hasReps = exercise.kind === 'weight' || exercise.kind === 'reps';
  const isTime = exercise.kind === 'time';
  const timeInfo = parseSeconds(item.repsLabel);
  const restSec = item.restSeconds ?? settings.restSeconds;
  const step = settings.stepByExercise[item.exerciseId] ?? settings.weightStep;

  const sel = Math.min(selected, sets.length - 1);
  const cur = sets[sel];
  const suggestIncrease = shouldIncrease(item, history) && (cur.weight ?? 0) <= lastMax;
  const allDone = sets.every((s) => s.done);
  const isLast = idx === items.length - 1;
  const doneCount = active.entries.filter((e) => e.sets.every((s) => s.done)).length;

  const go = useCallback(
    (to: number) => {
      if (to < 0 || to >= items.length) return;
      setDir(to > idx ? 1 : -1);
      setSelected(firstOpen(active.entries[to].sets));
      patchActive((a) => ({ ...a, index: to }));
    },
    [idx, items.length, active.entries],
  );

  const setSets = (fn: (s: SetLog[]) => SetLog[]) =>
    patchActive((a) => ({
      ...a,
      entries: a.entries.map((e, i) => (i === idx ? { ...e, sets: fn(e.sets) } : e)),
    }));

  const updateCur = (patch: Partial<SetLog>) =>
    setSets((ss) => ss.map((s, i) => (i === sel ? { ...s, ...patch } : s)));

  const completeSet = () => {
    unlockAudio();
    tick();
    const done = { ...cur, done: true };
    // Folgende offene Sätze übernehmen Gewicht bzw. Dauer des gerade erledigten Satzes
    const next = sets.map((s, i) =>
      i === sel
        ? done
        : i > sel && !s.done && (hasWeight || isTime)
          ? { ...s, ...(hasWeight ? { weight: done.weight } : {}), ...(isTime ? { seconds: done.seconds } : {}) }
          : s,
    );
    setSets(() => next);
    const open = firstOpen(next);
    setSelected(open);

    const finishedAll = next.every((s) => s.done) && active.entries.every((e, i) => i === idx || e.sets.every((s) => s.done));
    const wantsRest = workout.rest && exercise.kind !== 'check' && !finishedAll;
    if (wantsRest) {
      patchActive((a) => ({
        ...a,
        restEndsAt: Date.now() + restSec * 1000,
        restTotal: restSec,
      }));
    }
    // Nach dem letzten Satz automatisch weiter, wenn keine Pause läuft
    if (next.every((s) => s.done) && !wantsRest && !isLast) setTimeout(() => go(idx + 1), 350);
  };

  const primary = () => {
    if (!cur.done && isTime) {
      unlockAudio();
      return setTimerOpen(true);
    }
    if (!cur.done) return completeSet();
    if (allDone) return isLast ? setSheet('summary') : go(idx + 1);
    // ausgewählter Satz ist erledigt → Haken entfernen
    updateCur({ done: false });
  };

  const closeRest = useCallback(() => {
    patchActive((a) => ({ ...a, restEndsAt: undefined }));
    // Wenn die Übung fertig ist, nach der Pause zur nächsten
    if (active.entries[idx].sets.every((s) => s.done) && idx < items.length - 1) go(idx + 1);
  }, [active.entries, idx, items.length, go]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -500) go(idx + 1);
    else if (info.offset.x > 70 || info.velocity.x > 500) go(idx - 1);
  };

  const nextItem = items[idx + 1];
  const restNext = allDone || sets.filter((s) => !s.done).length === 0
    ? nextItem ? nextItem.name : 'Abschluss'
    : `${exercise.name} · Satz ${firstOpen(sets) + 1}`;

  let primaryLabel: React.ReactNode;
  if (!cur.done && isTime)
    primaryLabel = (
      <>
        <Play size={26} strokeWidth={3} fill="currentColor" /> Satz {sel + 1} starten
      </>
    );
  else if (!cur.done)
    primaryLabel = (
      <>
        <Check size={28} strokeWidth={3} /> Satz {sel + 1} erledigt
      </>
    );
  else if (allDone)
    primaryLabel = isLast ? (
      <>
        <Flag size={24} strokeWidth={2.75} /> Training abschliessen
      </>
    ) : (
      <>
        Nächste Übung <ChevronRight size={28} strokeWidth={3} />
      </>
    );
  else
    primaryLabel = (
      <>
        <Undo2 size={24} strokeWidth={2.75} /> Haken entfernen
      </>
    );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bg">
      {/* Kopfzeile */}
      <header className="pt-safe shrink-0 px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Training beenden"
            onClick={() => setSheet('exit')}
            className="grid h-12 w-12 place-items-center rounded-xl bg-surface text-mut active:scale-95"
          >
            <X size={24} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-bold">{workout.name}</div>
            <div className="text-xs font-semibold text-mut">
              {active.workoutId === 'legs' ? `Phase ${active.phase} · ` : ''}
              {doneCount} von {items.length} Übungen
            </div>
          </div>
          <div className="num text-[34px]">
            {idx + 1}
            <span className="text-mut">/{items.length}</span>
          </div>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {active.entries.map((e, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              onClick={() => go(i)}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                e.sets.every((s) => s.done) ? 'bg-acc' : i === idx ? 'bg-ink' : 'bg-surface-2'
              }`}
            />
          ))}
        </div>
      </header>

      {/* Übung */}
      <div className="relative min-h-0 flex-1">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={idx}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d * 60, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -60, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={onDragEnd}
            className="absolute inset-0 flex flex-col overflow-y-auto px-4 pb-3 pt-3"
          >
            {section && (
              <div className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-acc">{section}</div>
            )}
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight">
              {exercise.name}
              {item.isNew && (
                <span className="ml-2 inline-block -translate-y-1 rounded-md bg-ok/15 px-1.5 py-0.5 align-middle text-[11px] font-bold tracking-wider text-ok">
                  NEU
                </span>
              )}
            </h1>
            <div className="mt-1 text-[15px] font-semibold text-mut">
              <span className="text-ink">
                {item.sets} × {item.repsLabel}
              </span>
              {item.weightLabel && ` · ${item.weightLabel}`}
              {item.note && ` · ${item.note}`}
            </div>
            {last && (
              <div className="mt-1 text-[13px] font-medium text-mut">
                Zuletzt {fmtDate(last.date)}:{' '}
                {last.entry.sets
                  .filter((s) => s.done)
                  .map((s) => setText(s, hasWeight, hasReps))
                  .filter(Boolean)
                  .join(' · ') || 'erledigt'}
              </div>
            )}

            {suggestIncrease && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 flex items-center gap-2.5 rounded-2xl border-2 border-acc/70 bg-acc/10 py-1.5 pl-3 pr-1.5"
              >
                <TrendingUp className="shrink-0 text-acc" size={22} strokeWidth={2.75} />
                <div className="min-w-0 flex-1 text-[13px] leading-tight">
                  <div className="font-extrabold text-acc">Gewicht erhöhen?</div>
                  <div className="text-mut">2× in Folge alle Wdh. geschafft</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSets((ss) => ss.map((s) => (s.done ? s : { ...s, weight: (s.weight ?? 0) + step })))}
                  className="num h-11 shrink-0 rounded-xl bg-acc px-3 text-[22px] text-acc-ink active:scale-95"
                >
                  +{fmtKg(step)} kg
                </button>
              </motion.div>
            )}

            {/* Anzeigetafel */}
            <div className="mt-3 rounded-[26px] bg-board p-2.5">
              {hasWeight && (
                <Stepper
                  label="Kilo"
                  value={cur.weight ?? 0}
                  step={step}
                  format={fmtKg}
                  onChange={(weight) => updateCur({ weight })}
                  extra={
                    <div className="flex gap-1" role="group" aria-label="Schrittweite">
                      {STEPS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            updateSettings({ stepByExercise: { ...settings.stepByExercise, [item.exerciseId]: s } })
                          }
                          className={`num h-8 min-w-12 rounded-lg px-2 text-[17px] ${
                            s === step ? 'bg-board-ink text-board' : 'text-board-mut'
                          }`}
                        >
                          ±{fmtKg(s)}
                        </button>
                      ))}
                    </div>
                  }
                />
              )}
              {hasWeight && hasReps && <div className="mx-2 my-2 h-px bg-board-ink/15" />}
              {hasReps && (
                <Stepper label="Wiederholungen" value={cur.reps ?? 0} step={1} onChange={(reps) => updateCur({ reps })} />
              )}
              {isTime && (
                <>
                  <Stepper
                    label={timeInfo?.sides === 2 ? 'Sekunden pro Seite' : 'Sekunden'}
                    value={cur.seconds ?? 30}
                    step={5}
                    min={5}
                    onChange={(seconds) => updateCur({ seconds })}
                    extra={<span className="text-[12px] font-bold text-board-mut">Plan: {item.repsLabel}</span>}
                  />
                  {!cur.done && (
                    <button
                      type="button"
                      onClick={completeSet}
                      className="mx-auto mt-1 block h-10 rounded-lg px-3 text-[13px] font-bold text-board-mut underline underline-offset-4"
                    >
                      Ohne Timer abhaken
                    </button>
                  )}
                </>
              )}
              {!hasWeight && !hasReps && !isTime && (
                <div className="flex flex-col items-center py-4">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-board-mut">
                    {exercise.kind === 'time' ? 'Dauer' : 'Vorgabe'}
                  </span>
                  <span className="num mt-1 text-center text-[64px] text-board-ink">{item.repsLabel}</span>
                </div>
              )}
            </div>

          </motion.div>
        </AnimatePresence>
      </div>

      {/* Daumenzone */}
      <footer className="pb-safe shrink-0 border-t border-line bg-bg px-4 pt-3">
        {/* Sätze */}
        <div className="mb-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(sets.length, 5)}, minmax(0, 1fr))` }}>
          {sets.map((s, i) => (
            <motion.button
              key={i}
              type="button"
              onClick={() => setSelected(i)}
              animate={s.done ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={{ duration: 0.22 }}
              aria-pressed={s.done}
              aria-label={`Satz ${i + 1}${s.done ? ', erledigt' : ''}`}
              className={`relative flex h-[56px] flex-col items-center justify-center rounded-2xl border-2 transition-colors ${
                s.done
                  ? `border-acc bg-acc text-acc-ink ${i === sel ? 'ring-2 ring-ink ring-offset-2 ring-offset-bg' : ''}`
                  : i === sel
                    ? 'border-ink bg-surface-2 text-ink'
                    : 'border-transparent bg-surface text-mut'
              }`}
            >
              {s.done ? (
                <>
                  <Check size={22} strokeWidth={3.5} />
                  <span className="num text-[17px]">{setText(s, hasWeight, hasReps)}</span>
                </>
              ) : (
                <>
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em]">Satz</span>
                  <span className="num text-[30px]">{i + 1}</span>
                </>
              )}
            </motion.button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Vorherige Übung"
            disabled={idx === 0}
            onClick={() => go(idx - 1)}
            className="grid h-[76px] w-16 shrink-0 place-items-center rounded-2xl bg-surface text-ink active:scale-95 disabled:opacity-30"
          >
            <ChevronLeft size={30} strokeWidth={2.75} />
          </button>
          <motion.button
            type="button"
            onClick={primary}
            whileTap={{ scale: 0.97 }}
            className={`flex h-[76px] min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-[21px] font-extrabold ${
              cur.done && !allDone ? 'bg-surface-2 text-ink' : 'bg-acc text-acc-ink'
            }`}
          >
            {primaryLabel}
          </motion.button>
          <button
            type="button"
            aria-label="Nächste Übung"
            disabled={isLast}
            onClick={() => go(idx + 1)}
            className="grid h-[76px] w-16 shrink-0 place-items-center rounded-2xl bg-surface text-ink active:scale-95 disabled:opacity-30"
          >
            <ChevronRight size={30} strokeWidth={2.75} />
          </button>
        </div>
      </footer>

      <AnimatePresence>
        {active.restEndsAt && (
          <RestTimer
            key="rest"
            endsAt={active.restEndsAt}
            total={active.restTotal ?? restSec}
            vibrate={settings.vibrate}
            sound={settings.sound}
            nextLabel={restNext}
            onAdjust={(d) =>
              patchActive((a) => ({
                ...a,
                restEndsAt: Math.max(Date.now(), (a.restEndsAt ?? Date.now()) + d * 1000),
                restTotal: Math.max(15, (a.restTotal ?? restSec) + d),
              }))
            }
            onClose={closeRest}
          />
        )}
        {timerOpen && (
          <ExerciseTimer
            key="extimer"
            name={`${exercise.name} · Satz ${sel + 1}`}
            seconds={cur.seconds ?? timeInfo?.min ?? 30}
            sides={timeInfo?.sides ?? 1}
            sound={settings.sound}
            vibrate={settings.vibrate}
            onCancel={() => setTimerOpen(false)}
            onDone={() => {
              setTimerOpen(false);
              if (!cur.done) completeSet();
            }}
          />
        )}
        {sheet === 'exit' && (
          <ExitSheet key="exit" onClose={() => setSheet(null)} onSummary={() => setSheet('summary')} />
        )}
        {sheet === 'summary' && <Summary key="sum" active={active} onBack={() => setSheet(null)} />}
      </AnimatePresence>
    </div>
  );
}

function firstOpen(sets: SetLog[]) {
  const i = sets.findIndex((s) => !s.done);
  return i === -1 ? sets.length - 1 : i;
}

function setText(s: SetLog, w: boolean, r: boolean) {
  if (s.seconds != null) return `${s.seconds}s`;
  if (w && r) return `${fmtKg(s.weight ?? 0)}×${s.reps}`;
  if (w) return `${fmtKg(s.weight ?? 0)} kg`;
  if (r) return `${s.reps}×`;
  return '';
}

function ExitSheet({ onClose, onSummary }: { onClose: () => void; onSummary: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet onClose={onClose}>
      <h2 className="mb-4 text-xl font-extrabold">Training beenden?</h2>
      <div className="grid gap-2">
        <button
          type="button"
          onClick={() => (confirm ? discardWorkout() : setConfirm(true))}
          className={`${sheetBtn} ${confirm ? 'bg-game text-white' : 'border-2 border-game/50 text-game'}`}
        >
          {confirm ? 'Wirklich verwerfen' : 'Verwerfen'}
        </button>
        <button type="button" onClick={onSummary} className={`${sheetBtn} bg-surface-2`}>
          Speichern und beenden
        </button>
        <button type="button" onClick={onClose} className={`${sheetBtn} bg-acc text-acc-ink`}>
          Weiter trainieren
        </button>
      </div>
    </Sheet>
  );
}

function Summary({ active, onBack }: { active: ActiveWorkout; onBack: () => void }) {
  const [saving, setSaving] = useState(false);
  const plan = usePlan();
  const items = active.items;
  const all = active.entries.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done);
  const volume = active.entries.reduce(
    (sum, e) =>
      sum +
      e.sets.filter((s) => s.done && s.weight && s.reps).reduce((a, s) => a + (s.weight ?? 0) * (s.reps ?? 0), 0),
    0,
  );
  const minutes = Math.round((Date.now() - new Date(active.startedAt).getTime()) / 60000);

  const stat = (value: string, label: string) => (
    <div className="flex flex-col">
      <span className="num text-[52px] text-ink">{value}</span>
      <span className="text-xs font-bold uppercase tracking-[0.15em] text-mut">{label}</span>
    </div>
  );

  return (
    <Sheet onClose={onBack}>
      <h2 className="text-xl font-extrabold">{plan.workouts[active.workoutId].name} abschliessen</h2>
      <div className="my-5 grid grid-cols-3 gap-3">
        {stat(`${done.length}/${all.length}`, 'Sätze')}
        {stat(String(minutes), 'Minuten')}
        {stat(volume >= 1000 ? `${(volume / 1000).toFixed(1).replace('.', ',')}t` : String(Math.round(volume)), 'Volumen kg')}
      </div>
      <ul className="mb-4 max-h-[34vh] overflow-y-auto rounded-2xl bg-bg/50">
        {items.map(({ name }, i) => {
          const sets = active.entries[i].sets;
          const n = sets.filter((s) => s.done).length;
          return (
            <li key={i} className="flex items-center justify-between gap-3 border-t border-line px-3 py-2.5 first:border-t-0">
              <span className={`truncate text-[15px] font-semibold ${n === 0 ? 'text-mut line-through' : ''}`}>
                {name}
              </span>
              <span className={`num text-[22px] ${n === sets.length ? 'text-acc' : 'text-mut'}`}>
                {n}/{sets.length}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={onBack} className={`${sheetBtn.replace("w-full", "w-20")} bg-surface-2`} aria-label="Zurück">
          <ChevronLeft size={28} />
        </button>
        <button
          type="button"
          disabled={saving || done.length === 0}
          onClick={async () => {
            setSaving(true);
            await finishWorkout();
          }}
          className={`${sheetBtn} bg-acc text-acc-ink disabled:opacity-40`}
        >
          <Check size={26} strokeWidth={3} /> {saving ? 'Speichert…' : 'Speichern'}
        </button>
      </div>
    </Sheet>
  );
}
