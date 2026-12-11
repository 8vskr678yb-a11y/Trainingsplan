import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { alarm, blip } from '../lib/alarm';

interface Props {
  name: string;
  seconds: number;
  sides: 1 | 2;
  sound: boolean;
  vibrate: boolean;
  onDone: () => void;
  onCancel: () => void;
}

const PREP = 5;
const SWITCH = 5;

type Phase = { kind: 'prep' | 'work' | 'switch'; len: number; label: string };

/** Countdown für Dauer-Übungen: Vorlauf → (Seite 1 → Wechsel → Seite 2) → Ton → fertig. */
export function ExerciseTimer({ name, seconds, sides, sound, vibrate, onDone, onCancel }: Props) {
  const phases = useMemo<Phase[]>(() => {
    const p: Phase[] = [{ kind: 'prep', len: PREP, label: 'Bereit machen' }];
    if (sides === 1) p.push({ kind: 'work', len: seconds, label: 'Los' });
    else
      p.push(
        { kind: 'work', len: seconds, label: 'Seite 1' },
        { kind: 'switch', len: SWITCH, label: 'Seite wechseln' },
        { kind: 'work', len: seconds, label: 'Seite 2' },
      );
    return p;
  }, [seconds, sides]);

  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const finished = useRef(false);
  const lastPhase = useRef(-1);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  // aktuelle Phase bestimmen
  let t = (now - start) / 1000;
  let idx = 0;
  while (idx < phases.length && t >= phases[idx].len) {
    t -= phases[idx].len;
    idx++;
  }
  const done = idx >= phases.length;
  const phase = phases[Math.min(idx, phases.length - 1)];
  const left = done ? 0 : Math.ceil(phase.len - t);
  const frac = done ? 1 : t / phase.len;

  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // Ende: Alarm und nach kurzer Zeit Satz abhaken (unabhängig von Re-Renders)
  useEffect(() => {
    if (!done) return;
    if (!finished.current) {
      finished.current = true;
      alarm({ vibrate, sound });
    }
    const id = window.setTimeout(() => doneRef.current(), 900);
    return () => clearTimeout(id);
  }, [done, vibrate, sound]);

  // Phasenwechsel: kurzer Ton
  useEffect(() => {
    if (done || idx === lastPhase.current) return;
    if (lastPhase.current !== -1) blip(sound, phases[idx].kind === 'work');
    lastPhase.current = idx;
  }, [done, idx, phases, sound]);

  const work = phase.kind === 'work';
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');

  return (
    <motion.div
      className={`fixed inset-0 z-30 flex flex-col px-4 ${done || work ? 'bg-board text-board-ink' : 'bg-surface text-ink'}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      role="timer"
    >
      <div className="pt-safe flex items-center justify-between">
        <span className="truncate text-[15px] font-bold opacity-80">{name}</span>
        <button type="button" aria-label="Abbrechen" onClick={onCancel} className="grid h-12 w-12 place-items-center rounded-xl bg-black/20 active:scale-95">
          <X size={24} />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="text-[13px] font-extrabold uppercase tracking-[0.2em] opacity-80">{done ? 'Geschafft' : phase.label}</div>
        <motion.div
          key={idx}
          initial={{ scale: 0.9, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          className="num text-[180px] leading-none"
        >
          {done ? <Check size={150} strokeWidth={3} /> : mm ? `${mm}:${ss}` : left}
        </motion.div>
        <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-black/25">
          <div className="h-full rounded-full bg-acc transition-[width] duration-100 ease-linear" style={{ width: `${frac * 100}%` }} />
        </div>
        {sides === 2 && (
          <div className="mt-3 text-sm font-bold opacity-70">
            {seconds} Sek pro Seite
          </div>
        )}
      </div>

      <div className="pb-safe pt-3">
        <button
          type="button"
          onClick={() => {
            finished.current = true;
            doneRef.current = () => {};
            onDone();
          }}
          className="flex h-[72px] w-full items-center justify-center gap-2 rounded-2xl bg-acc text-xl font-extrabold text-acc-ink active:scale-[0.98]"
        >
          <Check size={26} strokeWidth={3} /> Fertig, Satz abhaken
        </button>
      </div>
    </motion.div>
  );
}
