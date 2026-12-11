import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Sheet, sheetBtn } from '../components/Sheet';
import type { DayType, Kind, PlanItem, WorkoutId } from '../data/plan';
import { ensureExercise, isCustomPlan, resetPlan, setPlan, usePlan, withReps } from '../lib/plan';
import { fmtKg } from '../lib/progress';
import { useSettings } from '../lib/store';
import { TYPE_META } from './Today';

type View = { kind: 'home' } | { kind: 'workout'; id: WorkoutId } | { kind: 'week' };
type EditTarget = { workoutId: WorkoutId; section: number; index: number | 'new' };

const KINDS: { v: Kind; label: string }[] = [
  { v: 'weight', label: 'Kg + Wdh.' },
  { v: 'weightOnly', label: 'Nur Kg' },
  { v: 'reps', label: 'Nur Wdh.' },
  { v: 'time', label: 'Dauer' },
  { v: 'check', label: 'Abhaken' },
];
const IDS: WorkoutId[] = ['upper', 'legs', 'knee'];
const input =
  'h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-[16px] font-semibold text-ink placeholder:text-mut/60 focus:border-acc focus:outline-none';

export function PlanEditor({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState<View>({ kind: 'home' });
  const [dir, setDir] = useState(1);
  const open = (v: View) => {
    setDir(v.kind === 'home' ? -1 : 1);
    setView(v);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col bg-bg"
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', stiffness: 480, damping: 44 }}
    >
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.div
          key={view.kind === 'workout' ? view.id : view.kind}
          custom={dir}
          className="flex h-full flex-col"
          variants={{
            enter: (d: number) => ({ x: d * 50, opacity: 0 }),
            center: { x: 0, opacity: 1 },
            exit: (d: number) => ({ x: d * -50, opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.18 }}
        >
          {view.kind === 'home' && <Home onOpen={open} onClose={onClose} />}
          {view.kind === 'workout' && <WorkoutEdit id={view.id} onBack={() => open({ kind: 'home' })} />}
          {view.kind === 'week' && <WeekEdit onBack={() => open({ kind: 'home' })} />}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function Header({ title, onBack, backLabel, right }: { title: string; onBack: () => void; backLabel: string; right?: ReactNode }) {
  return (
    <header className="pt-safe shrink-0 px-2">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="flex h-12 items-center gap-1 rounded-xl pl-1 pr-3 text-[15px] font-bold text-mut active:bg-surface">
          <ChevronLeft size={26} /> {backLabel}
        </button>
        {right}
      </div>
      <h1 className="num px-2 text-[44px] uppercase">{title}</h1>
    </header>
  );
}

function Home({ onOpen, onClose }: { onOpen: (v: View) => void; onClose: () => void }) {
  const plan = usePlan();
  const [armed, setArmed] = useState(false);
  const custom = isCustomPlan(plan);

  const row = (label: string, sub: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className="flex min-h-[72px] w-full items-center gap-3 border-b border-line/70 px-1 text-left active:bg-surface/60"
    >
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-extrabold">{label}</div>
        <div className="text-[13px] font-semibold text-mut">{sub}</div>
      </div>
      <ChevronRight size={22} className="text-mut" />
    </button>
  );

  return (
    <>
      <header className="pt-safe flex shrink-0 items-center justify-between px-4">
        <h1 className="num mt-2 text-[44px] uppercase">Trainingsplan</h1>
        <button type="button" aria-label="Schliessen" onClick={onClose} className="grid h-12 w-12 place-items-center rounded-xl bg-surface text-mut active:scale-95">
          <X size={24} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <p className="mt-1 text-[13px] leading-snug text-mut">
          Änderungen gelten ab dem nächsten Training. Der Verlauf bleibt erhalten, auch wenn du Übungen umbenennst oder
          entfernst.
        </p>
        <div className="mt-4">
          {IDS.map((id) => {
            const n = plan.workouts[id].sections.reduce((a, s) => a + s.items.length, 0);
            return row(plan.workouts[id].name, id === 'legs' ? `${n} Einträge in 4 Abschnitten` : `${n} Übungen`, () => onOpen({ kind: 'workout', id }));
          })}
          {row(
            'Wochenplan',
            plan.week.map((d) => d.short + (d.type === 'gym' ? '·G' : d.type === 'vb' ? '·V' : d.type === 'game' ? '·S' : '')).join(' '),
            () => onOpen({ kind: 'week' }),
          )}
        </div>
        {custom && (
          <button
            type="button"
            onClick={() => {
              if (!armed) {
                setArmed(true);
                setTimeout(() => setArmed(false), 4000);
                return;
              }
              resetPlan();
              setArmed(false);
            }}
            className={`${sheetBtn} mt-8 ${armed ? 'bg-game text-white' : 'border-2 border-line text-mut'}`}
          >
            <RotateCcw size={20} /> {armed ? 'Wirklich zurücksetzen?' : 'Originalplan wiederherstellen'}
          </button>
        )}
      </div>
    </>
  );
}

function WorkoutEdit({ id, onBack }: { id: WorkoutId; onBack: () => void }) {
  const plan = usePlan();
  const w = plan.workouts[id];
  const [edit, setEdit] = useState<EditTarget | null>(null);

  const move = (si: number, i: number, d: -1 | 1) =>
    setPlan((p) => {
      const items = p.workouts[id].sections[si].items;
      const j = i + d;
      if (j < 0 || j >= items.length) return;
      [items[i], items[j]] = [items[j], items[i]];
    });

  return (
    <>
      <Header title={w.name} onBack={onBack} backLabel="Trainingsplan" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8">
        <label className="mt-2 block">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-mut">Name</span>
          <input
            className={`${input} mt-1`}
            value={w.name}
            onChange={(e) => setPlan((p) => void (p.workouts[id].name = e.target.value))}
            onBlur={(e) => !e.target.value.trim() && setPlan((p) => void (p.workouts[id].name = 'Training'))}
          />
        </label>
        <div className="mt-2 flex min-h-[60px] items-center justify-between border-b border-line/70">
          <div>
            <div className="text-[16px] font-bold">Pausentimer</div>
            <div className="text-[12px] text-mut">Nach jedem Satz</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={w.rest}
            onClick={() => setPlan((p) => void (p.workouts[id].rest = !p.workouts[id].rest))}
            className={`relative h-9 w-16 rounded-full transition-colors ${w.rest ? 'bg-acc' : 'bg-surface-2'}`}
          >
            <motion.span
              className={`absolute top-1 h-7 w-7 rounded-full ${w.rest ? 'bg-acc-ink' : 'bg-mut'}`}
              animate={{ left: w.rest ? 32 : 4 }}
              transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            />
          </button>
        </div>

        {w.sections.map((s, si) => (
          <section key={si} className="mt-6">
            {(s.title || s.phase) && (
              <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-acc">
                {s.title}
                {s.phase ? ` · Phase ${s.phase}` : ''}
              </h2>
            )}
            <ul>
              {s.items.map((it, i) => {
                const ex = plan.exercises[it.exerciseId];
                return (
                  <motion.li layout key={it.exerciseId + i} className="flex min-h-[64px] items-center gap-1 border-b border-line/70">
                    <button
                      type="button"
                      onClick={() => setEdit({ workoutId: id, section: si, index: i })}
                      className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-70"
                    >
                      <span className="num w-6 shrink-0 text-[20px] text-mut">{i + 1}</span>
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-bold">{ex?.name ?? it.exerciseId}</div>
                        <div className="truncate text-[13px] font-medium text-mut">
                          {it.sets} × {it.repsLabel}
                          {it.weight ? ` · ${fmtKg(it.weight)} kg` : it.weightLabel ? ` · ${it.weightLabel}` : ''}
                          {it.fromPhase ? ` · ab Phase ${it.fromPhase}` : ''}
                          {it.restSeconds ? ` · Pause ${Math.floor(it.restSeconds / 60)}:${String(it.restSeconds % 60).padStart(2, '0')}` : ''}
                        </div>
                      </div>
                    </button>
                    <button type="button" aria-label="Nach oben" disabled={i === 0} onClick={() => move(si, i, -1)} className="grid h-11 w-11 place-items-center rounded-xl text-mut active:bg-surface disabled:opacity-25">
                      <ArrowUp size={20} />
                    </button>
                    <button type="button" aria-label="Nach unten" disabled={i === s.items.length - 1} onClick={() => move(si, i, 1)} className="grid h-11 w-11 place-items-center rounded-xl text-mut active:bg-surface disabled:opacity-25">
                      <ArrowDown size={20} />
                    </button>
                  </motion.li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setEdit({ workoutId: id, section: si, index: 'new' })}
              className="mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-[15px] font-bold text-ink active:bg-surface"
            >
              <Plus size={20} strokeWidth={2.75} /> Übung hinzufügen
            </button>
          </section>
        ))}
      </div>

      <AnimatePresence>{edit && <ItemSheet key="item" target={edit} onClose={() => setEdit(null)} />}</AnimatePresence>
    </>
  );
}

function ItemSheet({ target, onClose }: { target: EditTarget; onClose: () => void }) {
  const plan = usePlan();
  const section = plan.workouts[target.workoutId].sections[target.section];
  const isNew = target.index === 'new';
  const orig: PlanItem | undefined = isNew ? undefined : section.items[target.index as number];
  const origEx = orig ? plan.exercises[orig.exerciseId] : undefined;

  const [name, setName] = useState(origEx?.name ?? '');
  const [kind, setKind] = useState<Kind>(origEx?.kind ?? 'weight');
  const [sets, setSets] = useState(orig?.sets ?? 3);
  const [reps, setReps] = useState(orig?.repsLabel ?? '8–10');
  const [weight, setWeight] = useState(orig?.weight != null ? String(orig.weight).replace('.', ',') : '');
  const [weightLabel, setWeightLabel] = useState(orig?.weightLabel ?? '');
  const [note, setNote] = useState(orig?.note ?? '');
  const [fromPhase, setFromPhase] = useState<0 | 2 | 3>(orig?.fromPhase ?? 0);
  const [rest, setRest] = useState<number | undefined>(orig?.restSeconds);
  const { restSeconds: defRest } = useSettings();
  const fmtRest = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const stepRest = (d: -1 | 1) => setRest((r) => Math.min(300, Math.max(15, (r ?? defRest) + d * 15)));
  const [armed, setArmed] = useState(false);
  const [err, setErr] = useState('');

  const hasWeight = kind === 'weight' || kind === 'weightOnly';
  const legsMain = target.workoutId === 'legs' && !section.phase;
  const otherNames = Object.values(plan.exercises).map((e) => e.name);

  const save = () => {
    const n = name.trim();
    if (!n) return setErr('Bitte einen Namen eingeben.');
    if (!reps.trim()) return setErr('Bitte Wiederholungen oder Dauer eingeben.');
    const wNum = weight.trim() ? Number(weight.replace(',', '.')) : undefined;
    if (wNum != null && (Number.isNaN(wNum) || wNum < 0)) return setErr('Gewicht ist keine gültige Zahl.');

    setPlan((p) => {
      let exId: string;
      const sameName = origEx && origEx.name.trim().toLowerCase() === n.toLowerCase();
      const other = Object.values(p.exercises).find((e) => e.name.trim().toLowerCase() === n.toLowerCase());
      if (orig && sameName) {
        exId = orig.exerciseId;
        p.exercises[exId].kind = kind;
      } else if (orig && !other) {
        // Umbenennen: gleiche ID, Verlauf bleibt
        exId = orig.exerciseId;
        p.exercises[exId] = { ...p.exercises[exId], name: n, kind };
      } else {
        exId = ensureExercise(p, n, kind);
      }
      const item: PlanItem = withReps({
        exerciseId: exId,
        sets,
        repsLabel: reps.trim(),
        ...(hasWeight && wNum != null ? { weight: wNum } : {}),
        // Geändertes Startgewicht gilt ab dem nächsten Training, auch wenn es schon Einheiten gibt
        ...(hasWeight && wNum != null && wNum !== orig?.weight
          ? { weightSetAt: new Date().toISOString() }
          : orig?.weightSetAt && wNum === orig.weight
            ? { weightSetAt: orig.weightSetAt }
            : {}),
        ...(hasWeight && weightLabel.trim() ? { weightLabel: weightLabel.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(orig?.isNew ? { isNew: true } : {}),
        ...(legsMain && fromPhase ? { fromPhase } : {}),
        ...(rest != null ? { restSeconds: rest } : {}),
      });
      const items = p.workouts[target.workoutId].sections[target.section].items;
      if (isNew) items.push(item);
      else items[target.index as number] = item;
    });
    onClose();
  };

  const remove = () => {
    if (!armed) {
      setArmed(true);
      setTimeout(() => setArmed(false), 4000);
      return;
    }
    setPlan((p) => void p.workouts[target.workoutId].sections[target.section].items.splice(target.index as number, 1));
    onClose();
  };

  return (
    <Sheet onClose={onClose}>
      <div className="max-h-[80vh] overflow-y-auto pb-2">
        <h2 className="text-xl font-extrabold">{isNew ? 'Übung hinzufügen' : 'Übung bearbeiten'}</h2>

        <Field label="Name" hint={isNew ? 'Gleicher Name wie eine frühere Übung = gemeinsamer Verlauf' : 'Umbenennen behält den Verlauf'}>
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="z.B. Bankdrücken" list="exercise-names" autoCapitalize="words" />
          <datalist id="exercise-names">
            {otherNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </Field>

        <Field label="Erfassen">
          <div className="grid grid-cols-3 gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.v}
                type="button"
                aria-pressed={kind === k.v}
                onClick={() => setKind(k.v)}
                className={`h-11 rounded-xl text-[14px] font-bold ${kind === k.v ? 'bg-acc text-acc-ink' : 'bg-surface-2 text-mut'}`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Field label="Sätze">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Weniger Sätze" onClick={() => setSets(Math.max(1, sets - 1))} className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2">
                <Minus size={20} strokeWidth={2.75} />
              </button>
              <span className="num w-10 text-center text-[32px]">{sets}</span>
              <button type="button" aria-label="Mehr Sätze" onClick={() => setSets(Math.min(10, sets + 1))} className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2">
                <Plus size={20} strokeWidth={2.75} />
              </button>
            </div>
          </Field>
          <Field label={kind === 'time' ? 'Dauer' : 'Wdh. / Vorgabe'}>
            <input className={input} value={reps} onChange={(e) => setReps(e.target.value)} placeholder={kind === 'time' ? '30 Sek' : '8–10'} />
          </Field>
        </div>

        {hasWeight && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Startgewicht (kg)">
              <input className={input} value={weight} onChange={(e) => setWeight(e.target.value)} inputMode="decimal" placeholder="leer = 0" />
            </Field>
            <Field label="Gewicht als Text">
              <input className={input} value={weightLabel} onChange={(e) => setWeightLabel(e.target.value)} placeholder="z.B. leicht" />
            </Field>
          </div>
        )}

        <Field label="Pause nach jedem Satz">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Kürzere Pause" onClick={() => stepRest(-1)} className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2">
              <Minus size={20} strokeWidth={2.75} />
            </button>
            <span className="num w-16 text-center text-[30px]">{fmtRest(rest ?? defRest)}</span>
            <button type="button" aria-label="Längere Pause" onClick={() => stepRest(1)} className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2">
              <Plus size={20} strokeWidth={2.75} />
            </button>
            <button
              type="button"
              onClick={() => setRest(undefined)}
              aria-pressed={rest == null}
              className={`ml-auto h-12 rounded-xl px-3 text-[14px] font-bold ${rest == null ? 'bg-acc text-acc-ink' : 'bg-surface-2 text-mut'}`}
            >
              Standard
            </button>
          </div>
        </Field>

        <Field label="Notiz">
          <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" />
        </Field>

        {legsMain && (
          <Field label="Im Training ab">
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 2, 3] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={fromPhase === v}
                  onClick={() => setFromPhase(v)}
                  className={`h-11 rounded-xl text-[14px] font-bold ${fromPhase === v ? 'bg-acc text-acc-ink' : 'bg-surface-2 text-mut'}`}
                >
                  {v ? `Phase ${v}` : 'Immer'}
                </button>
              ))}
            </div>
          </Field>
        )}

        {err && <p className="mt-3 text-sm font-bold text-game">{err}</p>}

        <div className="mt-5 grid gap-2">
          <button type="button" onClick={save} className={`${sheetBtn} bg-acc text-acc-ink`}>
            {isNew ? 'Hinzufügen' : 'Speichern'}
          </button>
          {!isNew && (
            <button type="button" onClick={remove} className={`${sheetBtn} ${armed ? 'bg-game text-white' : 'border-2 border-game/50 text-game'}`}>
              {armed ? 'Wirklich entfernen?' : 'Aus diesem Training entfernen'}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mt-4" role="group" aria-label={label}>
      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-mut">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[12px] text-mut">{hint}</span>}
    </div>
  );
}

const TYPES: DayType[] = ['gym', 'vb', 'game', 'rest'];

function WeekEdit({ onBack }: { onBack: () => void }) {
  const plan = usePlan();
  return (
    <>
      <Header title="Wochenplan" onBack={onBack} backLabel="Trainingsplan" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8">
        {plan.week.map((d, i) => (
          <div key={i} className="border-b border-line/70 py-3">
            <div className="flex items-center gap-3">
              <span className="num w-10 text-[28px]">{d.short}</span>
              <div className="grid flex-1 grid-cols-4 gap-1">
                {TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={d.type === t}
                    onClick={() =>
                      setPlan((p) => {
                        const day = p.week[i];
                        day.type = t;
                        if (t === 'gym') {
                          day.workoutId = day.workoutId ?? 'upper';
                          day.label = p.workouts[day.workoutId].name;
                        } else {
                          delete day.workoutId;
                          day.label = t === 'vb' ? 'Volleyball' : t === 'game' ? 'Spiel' : 'Erholung';
                        }
                      })
                    }
                    className="h-10 rounded-lg text-[12px] font-bold"
                    style={
                      d.type === t
                        ? { background: TYPE_META[t].color, color: 'var(--acc-ink)' }
                        : { background: 'var(--surface-2)', color: 'var(--mut)' }
                    }
                  >
                    {t === 'rest' ? 'Frei' : TYPE_META[t].label === 'Volleyball' ? 'Volley' : TYPE_META[t].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2 pl-[52px]">
              {d.type === 'gym' ? (
                <div className="grid grid-cols-3 gap-1">
                  {IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={d.workoutId === id}
                      onClick={() =>
                        setPlan((p) => {
                          p.week[i].workoutId = id;
                          p.week[i].label = p.workouts[id].name;
                        })
                      }
                      className={`h-10 truncate rounded-lg px-1 text-[13px] font-bold ${d.workoutId === id ? 'bg-ink text-bg' : 'bg-surface text-mut'}`}
                    >
                      {plan.workouts[id].name}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  className={`${input} h-10`}
                  value={d.label}
                  onChange={(e) => setPlan((p) => void (p.week[i].label = e.target.value))}
                  aria-label={`Bezeichnung ${d.short}`}
                />
              )}
            </div>
          </div>
        ))}
        <label className="mt-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-[16px] font-bold">Saisonende</div>
            <div className="text-[12px] text-mut">Danach keine Spiele mehr</div>
          </div>
          <input
            type="date"
            value={plan.seasonEnd}
            onChange={(e) => e.target.value && setPlan((p) => void (p.seasonEnd = e.target.value))}
            className="h-12 rounded-xl border border-line bg-surface-2 px-3 text-[15px] font-bold text-ink [color-scheme:dark]"
          />
        </label>
      </div>
    </>
  );
}
