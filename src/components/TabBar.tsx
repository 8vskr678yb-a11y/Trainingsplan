import { motion } from 'framer-motion';
import { CalendarDays, ChartLine, Dumbbell } from 'lucide-react';

export type Tab = 'today' | 'week' | 'history';

const TABS: { id: Tab; label: string; Icon: typeof Dumbbell }[] = [
  { id: 'today', label: 'Heute', Icon: Dumbbell },
  { id: 'week', label: 'Woche', Icon: CalendarDays },
  { id: 'history', label: 'Verlauf', Icon: ChartLine },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="pb-tab shrink-0 border-t border-line bg-bg/95 px-2 backdrop-blur" aria-label="Navigation">
      <div className="grid grid-cols-3">
        {TABS.map(({ id, label, Icon }) => {
          const on = id === tab;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={on ? 'page' : undefined}
              className={`relative flex h-[58px] flex-col items-center justify-center gap-1 text-[12px] font-bold ${on ? 'text-ink' : 'text-mut'}`}
            >
              {on && (
                <motion.span
                  layoutId="tab-dot"
                  className="absolute top-0 h-[3px] w-10 rounded-b-full bg-acc"
                  transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                />
              )}
              <Icon size={24} strokeWidth={on ? 2.5 : 2} />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
