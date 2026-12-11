import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Download, Minus, Plus, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Sheet, sheetBtn } from '../components/Sheet';
import { db } from '../db';
import { applyBackup, exportBackup, readBackup, type Backup } from '../lib/backup';
import { fmtKg, phaseFor } from '../lib/progress';
import { isCustomPlan, usePlan } from '../lib/plan';
import { PlanEditor } from './PlanEditor';
import { updateSettings, useSettings } from '../lib/store';

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function Settings({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const plan = usePlan();
  const sessions = useLiveQuery(() => db.sessions.orderBy('date').reverse().toArray(), []) ?? [];
  const { phase, week } = phaseFor(settings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);

  const flash = (text: string, err = false) => {
    setMsg({ text, err });
    setTimeout(() => setMsg(null), 3500);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-bg"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', stiffness: 480, damping: 44 }}
    >
      <header className="pt-safe flex shrink-0 items-center justify-between px-4">
        <h1 className="num mt-2 text-[44px] uppercase">Einstellungen</h1>
        <button
          type="button"
          aria-label="Schliessen"
          onClick={onClose}
          className="grid h-12 w-12 place-items-center rounded-xl bg-surface text-mut active:scale-95"
        >
          <X size={24} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <Group title="Trainingsplan">
          <button
            type="button"
            onClick={() => setEditor(true)}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 border-b border-line/70 px-1 py-2 text-left active:bg-surface/60"
          >
            <div>
              <div className="text-[16px] font-bold">Übungen und Wochenplan bearbeiten</div>
              <div className="text-[12px] font-medium text-mut">
                {isCustomPlan(plan) ? 'Eigener Plan' : 'Originalplan aus trainingsplan.html'}
              </div>
            </div>
            <ChevronRight size={22} className="shrink-0 text-mut" />
          </button>
        </Group>

        <Group title="Training">
          <Row label="Bildschirm anlassen" hint="Während eines Trainings, damit du Timer und Ton nicht verpasst">
            <Toggle on={settings.keepAwake} onChange={(keepAwake) => updateSettings({ keepAwake })} />
          </Row>
        </Group>

        <Group title="Pause">
          <Row label="Pausendauer" hint="Standard nach jedem Satz, pro Übung im Plan änderbar">
            <div className="flex items-center gap-1">
              <RoundBtn label="Kürzer" onClick={() => updateSettings({ restSeconds: Math.max(30, settings.restSeconds - 15) })}>
                <Minus size={22} strokeWidth={2.75} />
              </RoundBtn>
              <span className="num w-[72px] text-center text-[34px]">{fmtTime(settings.restSeconds)}</span>
              <RoundBtn label="Länger" onClick={() => updateSettings({ restSeconds: Math.min(300, settings.restSeconds + 15) })}>
                <Plus size={22} strokeWidth={2.75} />
              </RoundBtn>
            </div>
          </Row>
          <Row label="Ton am Ende">
            <Toggle on={settings.sound} onChange={(sound) => updateSettings({ sound })} />
          </Row>
          <Row label="Vibration am Ende" hint="Auf dem iPhone von Safari nicht unterstützt">
            <Toggle on={settings.vibrate} onChange={(vibrate) => updateSettings({ vibrate })} />
          </Row>
        </Group>

        <Group title="Gewicht">
          <Row label="Standard-Schritt" hint="Pro Übung im Training änderbar">
            <Segmented
              value={settings.weightStep}
              options={[1, 2.5, 5].map((v) => ({ v, label: `±${fmtKg(v)}` }))}
              onChange={(weightStep) => updateSettings({ weightStep })}
            />
          </Row>
        </Group>

        <Group title="Legday-Phase">
          <Row label="Start Phase 1" hint={settings.phaseStart ? `Aktuell Woche ${week} · Phase ${phase}` : 'Wird beim ersten Legday gesetzt'}>
            <input
              type="date"
              value={settings.phaseStart ?? ''}
              onChange={(e) => updateSettings({ phaseStart: e.target.value || undefined })}
              className="h-12 rounded-xl border border-line bg-surface-2 px-3 text-[15px] font-bold text-ink [color-scheme:dark]"
            />
          </Row>
          <Row label="Phase" hint="Woche 1–3: Phase 1 · 4–7: Phase 2 · ab 8: Phase 3">
            <Segmented
              value={settings.phaseOverride ?? 0}
              options={[
                { v: 0, label: 'Auto' },
                { v: 1, label: '1' },
                { v: 2, label: '2' },
                { v: 3, label: '3' },
              ]}
              onChange={(v) => updateSettings({ phaseOverride: v ? (v as 1 | 2 | 3) : undefined })}
            />
          </Row>
        </Group>

        <Group title="Datensicherung">
          <p className="px-1 pb-3 text-[13px] leading-snug text-mut">
            Alle Daten liegen nur auf diesem Gerät. Exportiere regelmässig eine Sicherung, z.B. in die Dateien-App
            oder iCloud Drive.
            <br />
            {settings.lastExport ? `Letzter Export: ${fmtDay(settings.lastExport)}` : 'Noch nie exportiert.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                const r = await exportBackup();
                if (r !== 'cancelled') flash(`${sessions.length} ${sessions.length === 1 ? 'Training' : 'Trainings'} exportiert.`);
              }}
              className={`${sheetBtn} bg-acc text-acc-ink`}
            >
              <Download size={22} strokeWidth={2.75} /> Export
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className={`${sheetBtn} bg-surface-2`}>
              <Upload size={22} strokeWidth={2.75} /> Import
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                setPending(await readBackup(f));
              } catch (err) {
                flash((err as Error).message, true);
              }
            }}
          />
          <AnimatePresence>
            {msg && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                role="status"
                className={`mt-3 px-1 text-sm font-bold ${msg.err ? 'text-game' : 'text-acc'}`}
              >
                {msg.text}
              </motion.p>
            )}
          </AnimatePresence>
        </Group>

        <Group title={`Gespeicherte Trainings (${sessions.length})`}>
          {sessions.length === 0 && <p className="px-1 text-[14px] text-mut">Noch keine.</p>}
          <ul>
            {sessions.map((s) => {
              const sets = s.entries.reduce((n, e) => n + e.sets.length, 0);
              const armed = confirmDel === s.id;
              return (
                <li key={s.id} className="flex min-h-[60px] items-center gap-3 border-b border-line/70 py-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold">{plan.workouts[s.workoutId]?.name ?? s.workoutId}</div>
                    <div className="text-[13px] font-semibold text-mut">
                      {fmtDay(s.date)} · {sets} {sets === 1 ? 'Satz' : 'Sätze'}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={armed ? 'Löschen bestätigen' : 'Training löschen'}
                    onClick={async () => {
                      if (!armed) {
                        setConfirmDel(s.id);
                        setTimeout(() => setConfirmDel((c) => (c === s.id ? null : c)), 4000);
                        return;
                      }
                      await db.sessions.delete(s.id);
                      setConfirmDel(null);
                    }}
                    className={`flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-colors ${
                      armed ? 'bg-game text-white' : 'text-mut'
                    }`}
                  >
                    <Trash2 size={18} strokeWidth={2.5} />
                    {armed && 'Löschen?'}
                  </button>
                </li>
              );
            })}
          </ul>
        </Group>
      </div>

      <div className="pb-safe shrink-0 border-t border-line px-4 pt-3">
        <button type="button" onClick={onClose} className={`${sheetBtn} bg-surface-2`}>
          Fertig
        </button>
      </div>

      <AnimatePresence>{editor && <PlanEditor key="editor" onClose={() => setEditor(false)} />}</AnimatePresence>

      <AnimatePresence>
        {pending && (
          <Sheet key="import" onClose={() => setPending(null)}>
            <h2 className="text-xl font-extrabold">Sicherung importieren</h2>
            <p className="mb-4 mt-1 text-[14px] text-mut">
              {pending.sessions.length} {pending.sessions.length === 1 ? 'Training' : 'Trainings'} vom {fmtDay(pending.exportedAt)}. Auf dem Gerät sind {sessions.length}.
            </p>
            <div className="grid gap-2">
              <button
                type="button"
                className={`${sheetBtn} bg-acc text-acc-ink`}
                onClick={async () => {
                  await applyBackup(pending, 'merge');
                  setPending(null);
                  flash('Zusammengeführt.');
                }}
              >
                Zusammenführen
              </button>
              <button
                type="button"
                className={`${sheetBtn} border-2 border-game/50 text-game`}
                onClick={async () => {
                  await applyBackup(pending, 'replace');
                  setPending(null);
                  flash('Daten ersetzt.');
                }}
              >
                Alles ersetzen
              </button>
              <button type="button" className={`${sheetBtn} bg-surface-2`} onClick={() => setPending(null)}>
                Abbrechen
              </button>
            </div>
            <p className="mt-3 text-[12px] leading-snug text-mut">
              Zusammenführen behält alles und ergänzt fehlende Trainings. Ersetzen löscht zuerst alle Trainings auf
              diesem Gerät.
            </p>
          </Sheet>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-mut">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[68px] items-center justify-between gap-3 border-b border-line/70 px-1 py-2">
      <div className="min-w-0">
        <div className="text-[16px] font-bold">{label}</div>
        {hint && <div className="text-[12px] font-medium leading-snug text-mut">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function RoundBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2 active:scale-95">
      {children}
    </button>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-9 w-16 rounded-full transition-colors ${on ? 'bg-acc' : 'bg-surface-2'}`}
    >
      <motion.span
        className={`absolute top-1 h-7 w-7 rounded-full ${on ? 'bg-acc-ink' : 'bg-mut'}`}
        animate={{ left: on ? 32 : 4 }}
        transition={{ type: 'spring', stiffness: 700, damping: 40 }}
      />
    </button>
  );
}

function Segmented<T extends number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={o.v === value}
          onClick={() => onChange(o.v)}
          className={`num h-11 min-w-11 rounded-lg px-2.5 text-[19px] ${o.v === value ? 'bg-acc text-acc-ink' : 'text-mut'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
