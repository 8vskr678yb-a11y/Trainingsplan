import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { WeightChart, type Point } from '../components/WeightChart';
import type { PlanItem, WorkoutId } from '../data/plan';
import { exerciseOf, usePlan, type PlanData } from '../lib/plan';
import { db, type Entry, type Session } from '../db';
import { fmtDate, fmtKg, historyFor, shouldIncrease } from '../lib/progress';

const ORDER: WorkoutId[] = ['upper', 'legs', 'knee'];

/** Übungen pro Workout, ohne Doppelte (z.B. Hip Thrust in mehreren Phasen) + frühere Übungen mit Verlauf. */
function exercisesByWorkout(plan: PlanData, sessions: Session[]) {
  const all = new Set<string>();
  const groups: { title: string; items: PlanItem[]; former?: boolean }[] = ORDER.map((id: WorkoutId) => {
    const seen = new Map<string, PlanItem>();
    for (const s of plan.workouts[id].sections)
      for (const it of s.items) if (!seen.has(it.exerciseId)) seen.set(it.exerciseId, it);
    seen.forEach((_, k) => all.add(k));
    return { title: plan.workouts[id].name, items: [...seen.values()] };
  });
  const former = new Map<string, PlanItem>();
  for (const s of sessions)
    for (const e of s.entries)
      if (!all.has(e.exerciseId) && !former.has(e.exerciseId))
        former.set(e.exerciseId, { exerciseId: e.exerciseId, sets: e.sets.length, repsLabel: '' });
  if (former.size) groups.push({ title: 'Frühere Übungen', items: [...former.values()], former: true });
  return groups;
}

const hasW = (id: string) => ['weight', 'weightOnly'].includes(exerciseOf(id).kind);
const hasR = (id: string) => ['weight', 'reps'].includes(exerciseOf(id).kind);
const maxW = (e: Entry) => Math.max(...e.sets.map((s) => s.weight ?? 0));
const maxR = (e: Entry) => Math.max(...e.sets.map((s) => s.reps ?? 0));
const maxS = (e: Entry) => Math.max(...e.sets.map((s) => s.seconds ?? 0));
const hasS = (id: string, e?: Entry) => exerciseOf(id).kind === 'time' && (!e || e.sets.some((s) => s.seconds != null));

function setsText(exerciseId: string, e: Entry) {
  const w = hasW(exerciseId);
  const r = hasR(exerciseId);
  if (hasS(exerciseId, e)) return e.sets.map((s) => (s.seconds != null ? `${s.seconds}s` : '✓')).join(' · ');
  if (!w && !r) return `${e.sets.length} ${e.sets.length === 1 ? 'Satz' : 'Sätze'} erledigt`;
  return e.sets.map((s) => [w ? fmtKg(s.weight ?? 0) : null, r ? s.reps : null].filter((x) => x != null).join('×')).join(' · ');
}

export function History() {
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const [open, setOpen] = useState<{ id: string; item: PlanItem } | null>(null);

  return (
    <div className="relative h-full overflow-hidden">
      <AnimatePresence initial={false} mode="popLayout">
        {open && sessions ? (
          <motion.div
            key="detail"
            className="absolute inset-0"
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Detail exerciseId={open.id} item={open.item} sessions={sessions} onBack={() => setOpen(null)} />
          </motion.div>
        ) : (
          <motion.div
            key="list"
            className="absolute inset-0"
            initial={{ x: -60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -60, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <List sessions={sessions ?? []} onOpen={(id, item) => setOpen({ id, item })} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function List({ sessions, onOpen }: { sessions: Session[]; onOpen: (id: string, item: PlanItem) => void }) {
  const plan = usePlan();
  const groups = useMemo(() => exercisesByWorkout(plan, sessions), [plan, sessions]);
  const first = sessions.reduce<string | null>((m, s) => (!m || s.date < m ? s.date : m), null);

  return (
    <div className="pt-safe h-full overflow-y-auto px-4 pb-6">
      <h1 className="num mt-6 text-[64px] uppercase">Verlauf</h1>
      <div className="text-[15px] font-semibold text-mut">
        {sessions.length === 0
          ? 'Noch keine Trainings gespeichert.'
          : `${sessions.length} ${sessions.length === 1 ? 'Training' : 'Trainings'} seit ${fmtDate(first!)}`}
      </div>

      {groups.map(({ title, items }) => (
        <section key={title} className="mt-6">
          <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-mut">{title}</h2>
          <ul>
            {items.map((item) => {
              const h = historyFor(sessions, item.exerciseId);
              const ex = exerciseOf(item.exerciseId);
              const latest = h[0]?.entry;
              const prev = h[1]?.entry;
              const w = hasW(item.exerciseId);
              const t = latest && hasS(item.exerciseId, latest);
              const val = latest ? (w ? maxW(latest) : hasR(item.exerciseId) ? maxR(latest) : t ? maxS(latest) : null) : null;
              const delta = latest && prev && w ? maxW(latest) - maxW(prev) : 0;
              const up = shouldIncrease(item, h);
              return (
                <li key={item.exerciseId}>
                  <button
                    type="button"
                    disabled={!latest}
                    onClick={() => onOpen(item.exerciseId, item)}
                    className="flex min-h-[64px] w-full items-center gap-3 border-b border-line/70 py-2 text-left active:bg-surface/60 disabled:opacity-45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold">
                        {ex.name}
                        {up && <TrendingUp size={15} strokeWidth={3} className="ml-1.5 inline -translate-y-px text-acc" />}
                      </div>
                      <div className="text-[13px] font-medium text-mut">
                        {latest ? `${h.length} ${h.length === 1 ? 'Einheit' : 'Einheiten'} · zuletzt ${fmtDate(h[0].date)}` : 'Noch keine Daten'}
                      </div>
                    </div>
                    {val != null && (
                      <div className="shrink-0 text-right">
                        <span className="num text-[28px]">{fmtKg(val)}</span>
                        <span className="ml-0.5 text-xs font-bold text-mut">{w ? 'kg' : t ? 'Sek' : 'Wdh.'}</span>
                        {delta !== 0 && (
                          <div className={`text-[12px] font-bold ${delta > 0 ? 'text-acc' : 'text-mut'}`}>
                            {delta > 0 ? '+' : '−'}
                            {fmtKg(Math.abs(delta))} kg
                          </div>
                        )}
                      </div>
                    )}
                    {latest && <ChevronRight size={20} className="shrink-0 text-mut" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Detail({
  exerciseId,
  item,
  sessions,
  onBack,
}: {
  exerciseId: string;
  item: PlanItem;
  sessions: Session[];
  onBack: () => void;
}) {
  const ex = exerciseOf(exerciseId);
  const h = historyFor(sessions, exerciseId); // neueste zuerst
  const w = hasW(exerciseId);
  const r = hasR(exerciseId);
  const t = hasS(exerciseId);
  const metric = w ? maxW : r ? maxR : t ? maxS : null;
  const unit = w ? 'kg' : t ? 'Sek' : 'Wdh.';

  const points: Point[] = metric
    ? h
        .slice()
        .reverse()
        .map(({ date, entry }) => ({ date, value: metric(entry), detail: setsText(exerciseId, entry) }))
        // ältere Dauer-Einträge ohne Sekunden nicht als 0 zeichnen
        .filter((p) => !t || p.value > 0)
    : [];

  const cur = points[points.length - 1];
  const firstP = points[0];
  const change = cur && firstP && points.length > 1 ? cur.value - firstP.value : 0;
  const best = points.length ? Math.max(...points.map((p) => p.value)) : 0;
  const up = shouldIncrease(item, h);

  return (
    <div className="flex h-full flex-col">
      <header className="pt-safe flex shrink-0 items-center gap-2 px-2">
        <button
          type="button"
          onClick={onBack}
          className="flex h-12 items-center gap-1 rounded-xl pl-1 pr-3 text-[15px] font-bold text-mut active:bg-surface"
        >
          <ChevronLeft size={26} /> Verlauf
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight">{ex.name}</h1>
        <div className="text-[15px] font-semibold text-mut">
          {item.repsLabel ? `Plan: ${item.sets} × ${item.repsLabel}` : 'Nicht mehr im Plan'}
        </div>

        {cur && (
          <div className="mt-4 flex items-end gap-6">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-mut">Aktuell</div>
              <div className="num text-[72px]">
                {fmtKg(cur.value)}
                <span className="ml-1 text-[22px] text-mut">{unit}</span>
              </div>
            </div>
            <div className="pb-2">
              {change !== 0 && (
                <div className={`num text-[28px] ${change > 0 ? 'text-acc' : 'text-mut'}`}>
                  {change > 0 ? '+' : '−'}
                  {fmtKg(Math.abs(change))}
                  <span className="ml-0.5 text-[15px]">{unit}</span>
                </div>
              )}
              <div className="text-[12px] font-semibold text-mut">
                {change !== 0 ? `seit ${fmtDate(firstP.date)}` : best === cur.value ? 'Bestwert' : `Bestwert ${fmtKg(best)}`}
              </div>
            </div>
          </div>
        )}

        {up && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border-2 border-acc/60 bg-acc/10 px-3 py-2 text-sm font-bold text-acc">
            <TrendingUp size={18} strokeWidth={2.75} /> Bereit für mehr Gewicht
          </div>
        )}

        {points.length > 0 && (
          <div className="-mx-1 mt-4">
            <WeightChart points={points} unit={unit} />
            {points.length === 1 && (
              <p className="px-1 text-[13px] text-mut">Die Kurve erscheint ab 2 Einheiten.</p>
            )}
          </div>
        )}

        <h2 className="mb-1 mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-mut">Alle Einheiten</h2>
        <ul>
          {h.map(({ date, entry }, i) => (
            <li key={date + i} className="flex items-center gap-3 border-b border-line/70 py-3">
              <div className="w-16 shrink-0">
                <div className="text-[15px] font-bold">{fmtDate(date)}</div>
                <div className="text-[12px] font-semibold text-mut">
                  {new Date(date).toLocaleDateString('de-CH', { weekday: 'short' })}
                </div>
              </div>
              <div className="min-w-0 flex-1 text-[14px] font-semibold text-mut">{setsText(exerciseId, entry)}</div>
              {metric && (
                <div className="num shrink-0 text-[26px]">
                  {fmtKg(metric(entry))}
                  <span className="ml-0.5 font-sans text-xs font-bold text-mut">{unit}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
