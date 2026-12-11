import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { usePlan } from '../lib/plan';
import { db } from '../db';
import { phaseFor } from '../lib/progress';
import { useSettings } from '../lib/store';
import { dayFor, sameLocalDay, weekdayIndex } from '../lib/week';
import { TYPE_META } from './Today';

/** ISO-Kalenderwoche */
function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86400000 + 1) / 7);
}

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('de-CH', o);

export function Week() {
  const plan = usePlan();
  const settings = useSettings();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState(1);

  const now = new Date();
  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(now.getDate() - weekdayIndex(now) + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const sunday = days[6];

  const rows = days.map((d) => {
    const day = dayFor(d);
    const done = sessions.filter((s) => sameLocalDay(s.date, d));
    const planDone = day.workoutId ? done.find((s) => s.workoutId === day.workoutId) : undefined;
    const extra = done.filter((s) => s !== planDone);
    return { d, day, planDone, extra };
  });

  const gymPlanned = rows.filter((r) => r.day.type === 'gym').length;
  const gymDone = new Set(rows.flatMap((r) => [r.planDone, ...r.extra].filter(Boolean).map((s) => s!.id))).size;
  const vb = rows.filter((r) => r.day.type === 'vb').length;
  const games = rows.filter((r) => r.day.type === 'game').length;
  const { phase } = phaseFor(settings, monday);
  const vbList = plan.week.filter((d) => d.type === 'vb').map((d) => d.short);
  const vbDays = vbList.length ? `Volleyball-Training ${vbList.join(', ')}` : 'Kein Volleyball-Training';

  const go = (n: number) => {
    setDir(n > offset ? 1 : -1);
    setOffset(n);
  };

  const label =
    offset === 0 ? 'Diese Woche' : offset === 1 ? 'Nächste Woche' : offset === -1 ? 'Letzte Woche' : `KW ${isoWeek(monday)}`;

  return (
    <div className="flex h-full flex-col">
      <div className="pt-safe min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={offset}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d * 50, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -50, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, i) => (i.offset.x < -70 ? go(offset + 1) : i.offset.x > 70 ? go(offset - 1) : null)}
          >
            <div className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-mut">
              KW {isoWeek(monday)} · {fmt(monday, { day: 'numeric', month: 'short' })} – {fmt(sunday, { day: 'numeric', month: 'short' })}
            </div>
            <h1 className="num mt-1 text-[56px] uppercase">{label}</h1>

            {/* Anzeigetafel */}
            <div className="mt-4 flex items-stretch gap-2">
              <div className="flex flex-1 flex-col justify-between rounded-2xl bg-board px-4 py-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-board-mut">Gym erledigt</span>
                <span className="num text-[60px] text-board-ink">
                  {gymDone}
                  <span className="text-board-mut">/{gymPlanned}</span>
                </span>
              </div>
              <div className="flex w-[34%] flex-col gap-2">
                <Count n={vb} label="Volleyball" color="var(--vb)" />
                <Count n={games} label={games ? 'Spiel' : 'Kein Spiel'} color="var(--game)" />
              </div>
            </div>

            {/* Tage */}
            <ol className="mt-5">
              {rows.map(({ d, day, planDone, extra }, i) => {
                const isToday = sameLocalDay(d.toISOString(), now);
                const past = d < now && !isToday;
                const meta = TYPE_META[day.type];
                const sets = planDone?.entries.reduce((n, e) => n + e.sets.length, 0);
                return (
                  <li
                    key={i}
                    className={`relative flex min-h-[72px] items-center gap-3 border-b border-line/70 py-2.5 pl-3 pr-1 ${
                      isToday ? 'rounded-xl border-transparent bg-surface-2' : ''
                    }`}
                  >
                    <span className="absolute inset-y-3 left-0 w-1 rounded-full" style={{ background: meta.color, opacity: day.type === 'rest' ? 0.35 : 1 }} />
                    <div className="w-12 shrink-0 pl-1">
                      <div className={`num text-[28px] ${isToday ? 'text-ink' : past ? 'text-mut' : 'text-ink/80'}`}>{day.short}</div>
                      <div className="text-[12px] font-semibold text-mut">{fmt(d, { day: 'numeric', month: 'numeric' })}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-bold">
                        {day.workoutId ? plan.workouts[day.workoutId].name : day.label}
                        {isToday && <span className="ml-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-acc">Heute</span>}
                      </div>
                      <div className="truncate text-[13px] font-semibold" style={{ color: meta.color }}>
                        {meta.label}
                        {day.workoutId === 'legs' && <span className="text-mut"> · Phase {phase}</span>}
                      </div>
                      {extra.map((s) => (
                        <div key={s.id} className="mt-0.5 flex items-center gap-1 text-[13px] font-bold text-acc">
                          <Check size={14} strokeWidth={3} /> + {plan.workouts[s.workoutId].name}
                        </div>
                      ))}
                    </div>
                    {planDone ? (
                      <motion.div
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex shrink-0 items-center gap-1.5 rounded-xl bg-acc px-2.5 py-1.5 text-acc-ink"
                      >
                        <Check size={18} strokeWidth={3.25} />
                        <span className="num text-[20px]">{sets}</span>
                        <span className="text-[11px] font-bold">Sätze</span>
                      </motion.div>
                    ) : day.type === 'gym' && past ? (
                      <span className="shrink-0 text-[13px] font-semibold text-mut">nicht erfasst</span>
                    ) : null}
                  </li>
                );
              })}
            </ol>

            <p className="mt-4 text-[13px] text-mut">
              {vbDays} · Spiele bis{' '}
              {new Date(plan.seasonEnd + 'T12:00:00').toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Wochen blättern (Daumenzone) */}
      <div className="flex shrink-0 gap-2 px-4 pb-3 pt-2">
        <button
          type="button"
          aria-label="Vorherige Woche"
          onClick={() => go(offset - 1)}
          className="grid h-14 w-16 place-items-center rounded-2xl bg-surface active:scale-95"
        >
          <ChevronLeft size={28} strokeWidth={2.75} />
        </button>
        <button
          type="button"
          disabled={offset === 0}
          onClick={() => go(0)}
          className="h-14 flex-1 rounded-2xl bg-surface text-[16px] font-bold active:scale-[0.98] disabled:text-mut"
        >
          {offset === 0 ? `KW ${isoWeek(monday)}` : 'Zur aktuellen Woche'}
        </button>
        <button
          type="button"
          aria-label="Nächste Woche"
          onClick={() => go(offset + 1)}
          className="grid h-14 w-16 place-items-center rounded-2xl bg-surface active:scale-95"
        >
          <ChevronRight size={28} strokeWidth={2.75} />
        </button>
      </div>
    </div>
  );
}

function Count({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <div className="flex flex-1 items-center justify-between gap-2 rounded-2xl bg-surface px-3">
      <span className="text-[12px] font-bold leading-tight" style={{ color }}>
        {label}
      </span>
      <span className="num text-[34px]">{n}</span>
    </div>
  );
}
