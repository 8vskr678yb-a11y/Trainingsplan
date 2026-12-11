import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { useActive } from './lib/active';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { Workout } from './screens/Workout';

export default function App() {
  const active = useActive();
  const [tab, setTab] = useState<Tab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (active) return <Workout active={active} />;

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            {tab === 'today' && <Today onSettings={() => setSettingsOpen(true)} />}
            {tab === 'week' && <Week />}
            {tab === 'history' && <History />}
          </motion.div>
        </AnimatePresence>
      </div>
      <TabBar tab={tab} onChange={setTab} />
      <AnimatePresence>{settingsOpen && <Settings key="settings" onClose={() => setSettingsOpen(false)} />}</AnimatePresence>
    </div>
  );
}

