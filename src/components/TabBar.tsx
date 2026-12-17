import { CalendarDays, ChartLine, Dumbbell } from 'lucide-react';

export type Tab = 'today' | 'week' | 'history';

const TABS: { id: Tab; label: string; Icon: typeof Dumbbell }[] = [
  { id: 'today', label: 'Heute', Icon: Dumbbell },
  { id: 'week', label: 'Woche', Icon: CalendarDays },
  { id: 'history', label: 'Verlauf', Icon: ChartLine },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="pb-tab shrink-0 border-t border-line bg-bg px-2" aria-label="Navigation">
      <div className="grid grid-cols-3">
        {TABS.map(({ id, label, Icon }) => {
          const on = id === tab;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={on ? 'page' : undefined}
              className={`relative flex h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${on ? 'text-ink' : 'text-mut'}`}
            >
              <Icon size={24} strokeWidth={1.8} />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
