import { motion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { alarm } from '../lib/alarm';

interface Props {
  endsAt: number;
  total: number;
  vibrate: boolean;
  sound: boolean;
  nextLabel: string;
  onAdjust: (deltaSec: number) => void;
  onClose: () => void;
}

export function RestTimer({ endsAt, total, vibrate, sound, nextLabel, onAdjust, onClose }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = endsAt - now <= 0;

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!over) return;
    if (fired.current !== endsAt) {
      fired.current = endsAt;
      // Nur Alarm, wenn die Pause gerade erst geendet hat (nicht nach langem Hintergrund)
      if (Date.now() - endsAt < 15000) alarm({ vibrate, sound });
    }
    const t = window.setTimeout(() => closeRef.current(), 3500);
    return () => clearTimeout(t);
  }, [over, endsAt, vibrate, sound]);

  const frac = Math.min(1, Math.max(0, (endsAt - now) / (total * 1000)));
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');

  const small =
    'num h-16 flex-1 rounded-2xl bg-surface-2 text-[28px] text-ink active:scale-95 transition-transform';

  return (
    <motion.div
      className="fixed inset-0 z-30 flex flex-col justify-end bg-black/55"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <motion.div
        role="dialog"
        aria-label="Pause"
        className={`pb-safe rounded-t-[28px] border-t border-line px-4 pt-5 ${over ? 'bg-acc text-acc-ink' : 'bg-surface'}`}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 520, damping: 42 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, i) => i.offset.y > 90 && onClose()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-current opacity-25" />
        <div className="flex items-baseline justify-between">
          <span className={`text-sm font-bold uppercase tracking-[0.18em] ${over ? '' : 'text-mut'}`}>
            {over ? 'Pause vorbei' : 'Pause'}
          </span>
          <span className={`max-w-[60%] truncate text-right text-sm font-semibold ${over ? '' : 'text-mut'}`}>
            Als Nächstes: {nextLabel}
          </span>
        </div>

        <motion.div
          className="num my-2 text-center text-[148px]"
          animate={over ? { scale: [1, 1.06, 1] } : { scale: 1 }}
          transition={over ? { repeat: Infinity, duration: 0.6 } : undefined}
          aria-live="off"
        >
          {mm}:{ss}
        </motion.div>

        {/* Fortschrittsbalken */}
        <div className={`mb-4 h-2 overflow-hidden rounded-full ${over ? 'bg-black/15' : 'bg-surface-2'}`}>
          <div className="h-full rounded-full bg-acc transition-[width] duration-200 ease-linear" style={{ width: `${frac * 100}%` }} />
        </div>

        {!over && (
          <div className="mb-3 flex gap-2">
            <button type="button" className={small} onClick={() => onAdjust(-15)}>
              −15
            </button>
            <button type="button" className={small} onClick={() => onAdjust(15)}>
              +15
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`flex h-[72px] w-full items-center justify-center gap-2 rounded-2xl text-xl font-extrabold active:scale-[0.98] transition-transform ${
            over ? 'bg-acc-ink text-acc' : 'bg-ink text-bg'
          }`}
        >
          {over ? 'Weiter' : 'Pause überspringen'}
          <SkipForward size={22} strokeWidth={2.75} />
        </button>
      </motion.div>
    </motion.div>
  );
}
