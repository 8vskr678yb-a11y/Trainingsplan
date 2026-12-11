// Alle Daten 1:1 aus trainingsplan.html übernommen.

export type Kind =
  | 'weight' // Gewicht + Wiederholungen
  | 'weightOnly' // Gewicht, Wiederholungen nicht erfasst (z.B. Kadenz-Schema)
  | 'reps' // nur Wiederholungen
  | 'time' // Dauer, nur abhaken
  | 'check'; // nur abhaken

export interface Exercise {
  id: string;
  name: string;
  kind: Kind;
}

export interface PlanItem {
  exerciseId: string;
  sets: number;
  repsLabel: string; // Originaltext, z.B. "8–10" oder "30 Sek / Seite"
  repsMin?: number;
  repsMax?: number;
  weight?: number; // Startgewicht in kg
  weightSetAt?: string; // wann das Startgewicht im Plan zuletzt geändert wurde
  weightLabel?: string; // z.B. "leicht", wenn keine Zahl im Plan steht
  note?: string;
  restSeconds?: number; // eigene Pause nach jedem Satz (sonst Einstellung)
  isNew?: boolean;
  fromPhase?: 2 | 3;
}

export interface Section {
  title?: string;
  phase?: 1 | 2 | 3; // nur bei Legday-Knieteil
  items: PlanItem[];
}

export type WorkoutId = 'upper' | 'legs' | 'knee';

export interface Workout {
  id: WorkoutId;
  name: string;
  short: string;
  rest: boolean; // Pausentimer nach jedem Satz
  sections: Section[];
}

const ex = (id: string, name: string, kind: Kind): Exercise => ({ id, name, kind });

/** Dauer aus dem Label lesen: "30–45 Sek" → 30/45, "5 Min" → 300/300, "30 Sek / Seite" → 30 + sides 2 */
export function parseSeconds(label: string): { min: number; max: number; sides: 1 | 2 } | null {
  const m = label.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*(Sek|Min)/i);
  if (!m) return null;
  const f = /min/i.test(m[3]) ? 60 : 1;
  return { min: +m[1] * f, max: +(m[2] ?? m[1]) * f, sides: /Seite/i.test(label) ? 2 : 1 };
}

export const DEFAULT_EXERCISES: Record<string, Exercise> = Object.fromEntries(
  [
    // Oberkörper
    ex('latzug', 'Latzug', 'weight'),
    ex('shoulder-press', 'Shoulder Press', 'weight'),
    ex('seated-row', 'Seated Row', 'weight'),
    ex('butterfly', 'Butterfly', 'weight'),
    ex('reverse-butterfly', 'Reverse Butterfly', 'weight'),
    ex('aussenrotation', 'Aussenrotation am Kabel', 'weight'),
    ex('side-shoulder-lift', 'Side Shoulder Lift', 'weight'),
    ex('jona', 'Jona Übung', 'weightOnly'),
    ex('preacher-curls', 'Preacher Curls', 'weight'),
    ex('triceps', 'Triceps Extension / Pull downs', 'weight'),
    ex('skull-crushers', 'Skull Crushers (Jona)', 'weight'),
    // Legday Knieteil
    ex('aufwaermen', 'Aufwärmen: Velo + Routine', 'check'),
    ex('wandsitz', 'Wandsitz', 'time'),
    ex('hip-thrust', 'Hip Thrust', 'weight'),
    ex('einbeinstand', 'Einbeinstand', 'time'),
    ex('beinpresse', 'Beinpresse', 'weight'),
    ex('step-up', 'Step-up', 'reps'),
    ex('box-squat', 'Box Squat', 'weight'),
    ex('step-down', 'Step-down', 'reps'),
    // Beine und Core
    ex('prone-leg-curl', 'Prone Leg Curl', 'weight'),
    ex('hip-abduction', 'Hip Abduction', 'weight'),
    ex('hip-adduction', 'Hip Adduction', 'weight'),
    ex('calf-raise', 'Calf Raise', 'weight'),
    ex('calf-raise-single', 'Calf Raise einbeinig', 'reps'),
    ex('side-plank-abd', 'Side Plank Abduktoren', 'check'),
    ex('side-plank-add', 'Side Plank Adduktoren', 'check'),
    ex('jona-2', 'Jona Übung 2', 'weight'),
    ex('roll-outs', 'Roll Outs', 'reps'),
    ex('russian-twists', 'Russian Twists', 'weight'),
    // Knie-Routine
    ex('short-foot', 'Short Foot', 'check'),
    ex('zehen-yoga', 'Zehen-Yoga', 'reps'),
    ex('knee-to-wall', 'Knee-to-Wall', 'reps'),
    ex('wadendehnung', 'Wadendehnung', 'time'),
    ex('clamshell', 'Clamshell mit Band', 'reps'),
    ex('glute-bridge', 'Glute Bridge', 'reps'),
  ].map((e) => [e.id, e]),
);

/** Zahlenbereich aus dem Label lesen: "8–10" → 8/10, "12" → 12/12, "10 / Seite" → 10/10 */
export function parseReps(repsLabel: string): { repsMin?: number; repsMax?: number } {
  const m = /Sek|Min/.test(repsLabel) ? null : repsLabel.match(/^(\d+)(?:\s*[–-]\s*(\d+))?/);
  return m ? { repsMin: +m[1], repsMax: +(m[2] ?? m[1]) } : { repsMin: undefined, repsMax: undefined };
}

const it = (exerciseId: string, sets: number, repsLabel: string, extra: Partial<PlanItem> = {}): PlanItem => {
  const range = parseReps(repsLabel);
  const out: PlanItem = { exerciseId, sets, repsLabel, ...extra };
  if (range.repsMin != null) Object.assign(out, range);
  return out;
};

const warmup = it('aufwaermen', 1, '5 Min', { note: 'Hoher Sattel' });

export const DEFAULT_WORKOUTS: Record<WorkoutId, Workout> = {
  upper: {
    id: 'upper',
    name: 'Oberkörper',
    short: 'Oben',
    rest: true,
    sections: [
      {
        items: [
          it('latzug', 3, '8–10', { weight: 79 }),
          it('shoulder-press', 3, '6–8', { weight: 27 }),
          it('seated-row', 3, '8–10', { weight: 59 }),
          it('butterfly', 3, '8–10', { weight: 86 }),
          it('reverse-butterfly', 2, '8–10', { weight: 66 }),
          it('aussenrotation', 2, '12–15', { weightLabel: 'leicht', isNew: true }),
          it('side-shoulder-lift', 2, '8–10', { weight: 7 }),
          {
            exerciseId: 'jona',
            sets: 3,
            repsLabel: '4-1-2 · 3-7 · 3-4',
            weight: 4,
            note: 'Kadenz 4-1-2',
          },
          it('preacher-curls', 2, '6–8', { weight: 41 }),
          it('triceps', 3, '8–10', { weight: 23 }),
          it('skull-crushers', 3, '8–10', { weight: 15 }),
        ],
      },
    ],
  },
  legs: {
    id: 'legs',
    name: 'Legday',
    short: 'Beine',
    rest: true,
    sections: [
      {
        title: 'Knie-Teil',
        phase: 1,
        items: [
          warmup,
          it('wandsitz', 5, '30–45 Sek', { note: '45–60°' }),
          it('hip-thrust', 3, '12', { weightLabel: 'leicht' }),
          it('einbeinstand', 3, '30 Sek / Seite'),
        ],
      },
      {
        title: 'Knie-Teil',
        phase: 2,
        items: [
          warmup,
          it('beinpresse', 4, '10–12', { note: 'Bis ca. 70°' }),
          it('hip-thrust', 4, '10', { note: 'Mit Gewicht' }),
          it('step-up', 3, '10 / Seite', { note: 'Stufe 15–20 cm' }),
        ],
      },
      {
        title: 'Knie-Teil',
        phase: 3,
        items: [
          warmup,
          it('beinpresse', 3, '10'),
          it('box-squat', 3, '8', { note: 'Box schrittweise tiefer' }),
          it('hip-thrust', 4, '8–10', { note: 'Schwerer' }),
          it('step-down', 3, '8 / Seite', { note: '4 Sek runter' }),
        ],
      },
      {
        title: 'Beine und Core',
        items: [
          it('prone-leg-curl', 3, '12', { weight: 68, note: 'Über 90° nur schmerzfrei' }),
          it('hip-abduction', 3, '12', { weight: 66 }),
          it('hip-adduction', 2, '12', { weight: 66 }),
          it('calf-raise', 3, '10–12', { weight: 101, note: 'Knie nicht durchdrücken' }),
          it('calf-raise-single', 2, '12 / Seite', { note: 'Ab Phase 2', fromPhase: 2 }),
          it('side-plank-abd', 2, 'wie bisher'),
          it('side-plank-add', 2, 'wie bisher'),
          it('jona-2', 1, '20', { weight: 8, note: 'Max. 70° bis Phase 3' }),
          it('roll-outs', 3, '8–10'),
          it('russian-twists', 2, '20', { weight: 6 }),
        ],
      },
    ],
  },
  knee: {
    id: 'knee',
    name: 'Knie-Einheit B',
    short: 'Knie',
    rest: false,
    sections: [
      {
        items: [
          it('short-foot', 3, '10 × 5 Sek'),
          it('zehen-yoga', 2, '10'),
          it('knee-to-wall', 2, '10 / Seite'),
          it('wadendehnung', 2, '30 Sek / Seite'),
          it('clamshell', 2, '15 / Seite'),
          it('glute-bridge', 2, '12'),
        ],
      },
    ],
  },
};

// Wochenplan: 0 = Montag
export type DayType = 'gym' | 'vb' | 'game' | 'rest';
export interface Day {
  short: string;
  type: DayType;
  label: string;
  workoutId?: WorkoutId;
}

export const DEFAULT_WEEK: Day[] = [
  { short: 'Mo', type: 'vb', label: 'Volleyball reduziert' },
  { short: 'Di', type: 'gym', label: 'Legday', workoutId: 'legs' },
  { short: 'Mi', type: 'vb', label: 'Volleyball' },
  { short: 'Do', type: 'gym', label: 'Oberkörper', workoutId: 'upper' },
  { short: 'Fr', type: 'vb', label: 'Volleyball leicht' },
  { short: 'Sa', type: 'game', label: 'Spiel' },
  { short: 'So', type: 'gym', label: 'Knie-Einheit B', workoutId: 'knee' },
];

/** Spiele am Samstag bis Ende Mai (änderbar im Wochenplan). */
export const DEFAULT_SEASON_END = '2027-05-31';
