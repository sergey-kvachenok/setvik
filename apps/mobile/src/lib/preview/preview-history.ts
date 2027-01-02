import {
  DISTANCE_UNIT,
  type DistanceUnit,
  EXERCISE_TYPE,
  SIDES,
  WEIGHT_UNIT,
  type Workout,
} from '@setvik/shared/model';
import {
  makeExercise,
  makeHistory,
  makeSettings,
  type MemorySeed,
  testUuid,
} from '@setvik/shared/testing';
import { cardSettingsOf, MS_PER_DAY, MS_PER_MINUTE } from '@setvik/shared/workout';

import { LONGEST_NAMES, USUAL_NAMES } from './preview-programs';
import {
  PREVIEW_CATALOG,
  PREVIEW_EXERCISE,
  PREVIEW_HISTORY,
  PREVIEW_LONGEST_NAMED,
  type PreviewHistory,
} from './preview-query';
import { dayBefore } from './preview-workout';

// The finished workouts of a preview of «История» (requirements 7.1).

type Past = Parameters<typeof makeHistory>[0][number];
type Card = Past['cards'][number];
/** How many days ago, at what time of that day, and how long it took; null: that is not known. */
type When = readonly [daysAgo: number, hour: number, minute: number, took: number | null];

const KG = cardSettingsOf(makeExercise({ weightUnit: WEIGHT_UNIT.Kg }), makeSettings());

/** An exercise with the same weight in every set. */
const lifted = (
  key: string,
  weight: number | null,
  reps: readonly number[],
  more: Partial<Card> = {},
): Card => ({
  key,
  sets: reps.map((done) => ({ weight, reps: done })),
  ...more,
  settings: { ...KG, ...more.settings },
});
const { Cardio, Time } = EXERCISE_TYPE;
const plank = (key: string, seconds: readonly number[]): Card => ({
  key,
  settings: { ...KG, type: Time },
  sets: seconds.map((timeSec) => ({ timeSec })),
});
const run = (
  distance: number,
  minutes: number,
  distanceUnit: DistanceUnit = DISTANCE_UNIT.Km,
): Card => ({
  key: PREVIEW_CATALOG.TimedCardio,
  settings: { ...KG, type: Cardio, recordsDistance: true, recordsTime: true, distanceUnit },
  sets: [{ distance, timeSec: minutes * 60 }],
});

const UPPER: readonly Card[] = [
  lifted('incline-barbell-bench-press', 62.5, [8, 8, 8, 7]),
  lifted('lat-pulldown', 62.5, [10, 10, 10, 9]),
  lifted('lateral-raise', 10, [15, 15, 14]),
  lifted('skull-crusher', 32.5, [10, 10, 9]),
];
const LEGS: readonly Card[] = [
  lifted('front-squat', 70, [6, 6, 6, 6]),
  lifted('bulgarian-split-squat', 16, [10, 10, 10]),
  lifted('lying-leg-curl', 45, [12, 12, 11]),
  plank('side-plank', [45, 45, 40]),
];

/** One of each thing that is said of a past exercise besides its sets, with a warm-up and the sides apart. */
const REMARKS: readonly Card[] = [
  {
    key: PREVIEW_CATALOG.Edited,
    settings: KG,
    sets: [
      { weight: 40, reps: 10, isWarmUp: true },
      { weight: 80, reps: 5 },
      { weight: 80, reps: 5 },
      ...Array.from({ length: 3 }, () => ({ weight: 80, reps: 5, doneAt: null })),
    ],
  },
  {
    key: PREVIEW_CATALOG.Sided,
    settings: { ...KG, sides: SIDES.Apart },
    sets: [
      { weight: 20, repsLeft: 10, repsRight: 10 },
      { weight: 20, repsLeft: 10, repsRight: 8 },
    ],
  },
  lifted(PREVIEW_CATALOG.Untouched, 225, [5, 5], { settings: { weightUnit: WEIGHT_UNIT.Lb } }),
  // It records a time since then.
  lifted(PREVIEW_EXERCISE.WithoutGroup, 5, [12, 10], { isOwn: true }),
  run(3.5, 32, DISTANCE_UNIT.Mi),
];

type Started = Pick<Workout, 'programWorkoutId' | 'name' | 'programName'>;
/** Of a program that is there no more, so that nothing of a preview's programs is moved by it. */
const of = (programName: string, name = ''): Started => ({
  programWorkoutId: testUuid(0x1f0),
  name,
  programName,
});

const pastAt = (
  now: Date,
  [daysAgo, hour, minute, took]: When,
  cards: readonly Card[],
  from?: Started,
): Past => {
  const start = new Date(now.getTime() - daysAgo * MS_PER_DAY);
  start.setHours(hour, minute, 0, 0);
  return {
    workout: {
      ...from,
      localDay: dayBefore(now, daysAgo),
      startedAt: start.toISOString(),
      finishedAt:
        took === null ? null : new Date(start.getTime() + took * MS_PER_MINUTE).toISOString(),
    },
    cards,
  };
};

const [LEGS_A, UPPER_A, LEGS_B, UPPER_B] = USUAL_NAMES.ofActive;
const MINE = USUAL_NAMES.active;

/** Ten in the last weeks, two of them on one day, then one in four days, more than a page of them, and one of the year before. */
const several = (now: Date): readonly Past[] => [
  pastAt(now, [1, 18, 20, 51], UPPER, of(MINE, UPPER_B)),
  pastAt(now, [3, 11, 0, 58], LEGS, of(MINE, LEGS_B)),
  pastAt(now, [4, 7, 30, null], REMARKS),
  pastAt(now, [5, 18, 40, 52], UPPER, of(MINE, UPPER_A)),
  pastAt(now, [7, 19, 0, 46], LEGS, of(MINE, LEGS_A)),
  pastAt(now, [25, 19, 0, 57], UPPER, of(MINE, UPPER_B)),
  pastAt(now, [25, 7, 30, 32], [run(5, 32)]),
  ...Array.from({ length: 30 }, (_, at) =>
    at % 2 === 0
      ? pastAt(now, [27 + at * 4, 18, 30, 55], UPPER, of(MINE, UPPER_A))
      : pastAt(now, [27 + at * 4, 19, 10, 49], LEGS, of(MINE, LEGS_A)),
  ),
  pastAt(now, [400, 18, 0, 40], [run(4, 27)]),
];

/** One that has just ended, so that it may go on. */
const justFinished = (now: Date): Past => {
  const { workout, cards } = pastAt(now, [0, 0, 0, null], UPPER, of(MINE, UPPER_A));
  const startedAt = new Date(now.getTime() - 51 * MS_PER_MINUTE).toISOString();
  return { workout: { ...workout, startedAt, finishedAt: now.toISOString() }, cards };
};

/** Two of a day with the longest names there may be, of words and of one word. */
const longest = (now: Date): readonly Past[] => {
  const { active, other, ofActive } = LONGEST_NAMES;
  const [first, second] = ofActive;
  const cards = Object.values(PREVIEW_LONGEST_NAMED).map((key) =>
    lifted(key, 102.5, [12, 12, 12, 12, 10], { isOwn: true }),
  );
  return [
    pastAt(now, [1, 19, 0, 124], cards, of(active, first)),
    pastAt(now, [1, 7, 30, 101], cards, of(other, second)),
  ];
};

const pastOf = (history: PreviewHistory, now: Date): readonly Past[] => {
  if (history === PREVIEW_HISTORY.LongestNames) return longest(now);
  return history === PREVIEW_HISTORY.JustFinished ? [justFinished(now)] : several(now);
};

/** The rows of the finished workouts a preview opens with. */
export const previewHistorySeed = (history: PreviewHistory, now: Date): MemorySeed => {
  if (history === PREVIEW_HISTORY.None) return {};
  return makeHistory(pastOf(history, now));
};
