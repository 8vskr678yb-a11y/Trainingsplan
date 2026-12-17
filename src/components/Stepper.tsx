import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { tick } from '../lib/alarm';

interface Props {
  label: string;
  value: number;
  step: number;
  min?: number;
  format?: (n: number) => string;
  onChange: (n: number) => void;
  extra?: ReactNode; // rechts neben dem Label, z.B. Schrittweite
  unit?: string;
}

/** Gedrückt halten wiederholt den Schritt (schneller werdend). */
function useHold(fn: () => void) {
  const t = useRef<number | undefined>(undefined);
  const stop = () => {
    clearTimeout(t.current);
    t.current = undefined;
  };
  const start = () => {
    fn();
    let delay = 380;
    const loop = () => {
      fn();
      delay = Math.max(60, delay * 0.8);
      t.current = window.setTimeout(loop, delay);
    };
    t.current = window.setTimeout(loop, delay);
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      start();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

export function Stepper({ label, value, step, min = 0, format = String, onChange, extra, unit }: Props) {
  const latest = useRef(value);
  latest.current = value;
  const change = (dir: 1 | -1) => {
    const next = Math.max(min, Math.round((latest.current + dir * step) * 100) / 100);
    if (next !== latest.current) {
      latest.current = next;
      onChange(next);
      tick();
    }
  };
  const dec = useHold(() => change(-1));
  const inc = useHold(() => change(1));
  const prev = useRef(value);
  const dir = value >= prev.current ? 1 : -1;
  useEffect(() => {
    prev.current = value;
  }, [value]);

  const btn =
    'grid h-16 w-16 shrink-0 place-items-center rounded-full bg-board-btn text-board-ink active:scale-95 transition-transform';

  return (
    <div className="flex items-end gap-3 py-1">
      <div className="min-w-0 flex-1">
        <div className="flex h-8 items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-board-mut">{label}</span>
          {extra}
        </div>
        <div className="relative h-[64px] overflow-hidden">
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={value}
              custom={dir}
              initial={{ y: dir * 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: dir * -30, opacity: 0 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="num absolute inset-0 flex items-end pb-1 text-[60px] text-board-ink"
              aria-live="polite"
            >
              {format(value)}
              {unit && <span className="mb-1 ml-1 text-[18px] font-medium tracking-normal text-board-mut">{unit}</span>}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <button type="button" aria-label={`${label} verringern`} className={btn} {...dec}>
        <Minus size={26} strokeWidth={2.25} />
      </button>
      <button type="button" aria-label={`${label} erhöhen`} className={btn} {...inc}>
        <Plus size={26} strokeWidth={2.25} />
      </button>
    </div>
  );
}
