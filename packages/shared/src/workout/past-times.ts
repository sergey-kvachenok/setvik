import { type Recording, SET_FIELDS, setFieldsOf } from '../exercise/exercise-type';
import { strongestOf } from '../exercise/main-measure';
import { inPlaceOrder } from '../exercise/place-order';
import type { SetValues } from '../model/exercise';
import type { NumbersFrom } from '../model/exercise-constants';
import { exerciseKeyOf, NAMED_EXERCISE_FIELDS } from '../model/named-exercise';
import { TABLE_NAME } from '../model/row-change-tables';
import type { Workout, WorkoutExercise, WorkoutSet } from '../model/workout';
import { isDone, withUnits } from './card-sets';

// «Прошлый раз» and «Лучший раз» (requirements 3.2, 7.3): which times an exercise was done count, and
// which of them is the last and which the best. A time is a card of a finished workout.

const WORKOUT_FIELDS = ['localDay', 'startedAt'] as const satisfies readonly (keyof Workout)[];
const CARD_FIELDS = [
  'id',
  'workoutId',
  'position',
  ...NAMED_EXERCISE_FIELDS,
  'programExerciseId',
  'type',
  'weightUnit',
  'distanceUnit',
] as const satisfies readonly (keyof WorkoutExercise)[];
const DONE_SET_FIELDS = [
  'id',
  'position',
  ...SET_FIELDS,
  'doneAt',
] as const satisfies readonly (keyof WorkoutSet)[];

/** What is read of the history, a row for each set: the tables and their fields. */
export const PAST_SET = {
  workout: { table: TABLE_NAME.Workouts, fields: WORKOUT_FIELDS },
  card: { table: TABLE_NAME.WorkoutExercises, fields: CARD_FIELDS },
  set: { table: TABLE_NAME.WorkoutSets, fields: DONE_SET_FIELDS },
} as const;

/** A set of a finished workout, done or not, with its card and its workout. */
export type PastSet = {
  readonly workout: Pick<Workout, (typeof WORKOUT_FIELDS)[number]>;
  readonly card: Pick<WorkoutExercise, (typeof CARD_FIELDS)[number]>;
  readonly set: Pick<WorkoutSet, (typeof DONE_SET_FIELDS)[number]>;
};

/** A done set as it was recorded, and its place among the sets of its card. */
export type TimeSet = SetValues & { readonly position: number };

/** One time an exercise was done. */
export type PastTime = {
  /** The day of the workout. */
  readonly localDay: string;
  /** Its done sets, in their order; there is one. */
  readonly sets: readonly TimeSet[];
};

export type PastTimes = Readonly<Record<NumbersFrom, PastTime | null>>;

/** Of an exercise that was never done. */
export const NO_PAST_TIMES: PastTimes = { best: null, last: null };

type Card = Pick<PastSet, 'workout' | 'card'>;
/** A card with a done set, and those of it. */
type DoneCard = Card & { readonly sets: readonly PastSet['set'][] };

/** A day one of the workouts of a program was done, by the id of that one there. */
export type DayInProgram = Pick<Workout, 'localDay'> & { readonly programWorkoutId: string };

/** Days and instants compare as their texts do. */
const compare = (a: string, b: string): number => (a === b ? 0 : a < b ? -1 : 1);

const laterDayFirst = (a: Pick<Workout, 'localDay'>, b: Pick<Workout, 'localDay'>): number =>
  compare(b.localDay, a.localDay);

/** A later workout goes first, and in one workout the card that stands first. */
const latestFirst = (a: Card, b: Card): number =>
  laterDayFirst(a.workout, b.workout) ||
  compare(b.workout.startedAt, a.workout.startedAt) ||
  inPlaceOrder(a.card, b.card);

/** The cards of the exercise under the type it has now, each with its done sets; the later first. */
const doneCardsOf = (exercise: Recording, rows: readonly PastSet[]): readonly DoneCard[] => {
  const cards = new Map<string, Card & { readonly sets: PastSet['set'][] }>();
  for (const { workout, card, set } of rows) {
    if (card.type !== exercise.type || !isDone(set)) continue;
    const known = cards.get(card.id);
    if (known === undefined) cards.set(card.id, { workout, card, sets: [set] });
    else known.sets.push(set);
  }
  return [...cards.values()].sort(latestFirst);
};

const timeOf = ({ workout, card, sets }: DoneCard): PastTime => ({
  localDay: workout.localDay,
  sets: [...sets]
    .sort(inPlaceOrder)
    .map((set) => ({ ...withUnits(card, set), position: set.position })),
});

/** Whether a set of the time has a number the exercise records now. */
const saysSomething =
  (exercise: Recording) =>
  ({ sets }: PastTime): boolean =>
    sets.some((set) => setFieldsOf(exercise).some((field) => set[field] !== null));

/**
 * The best and the last of `times`, the later of which go first. The best has the strongest set by the main measure,
 * and of equal ones it is the later; there is none when no set has that measure. The last has at least one number the
 * exercise records now.
 */
const bestAndLastOf = (exercise: Recording, times: readonly PastTime[]): PastTimes => {
  let best: { readonly time: PastTime; readonly measure: number } | null = null;
  for (const time of times) {
    const measure = strongestOf(exercise, time.sets);
    if (measure !== null && (best === null || measure > best.measure)) best = { time, measure };
  }
  return { best: best?.time ?? null, last: times.find(saysSomething(exercise)) ?? null };
};

/**
 * The best and the last time of an exercise, from every set of it in the history. A time under another type
 * is neither (requirements 3.2 «Тип в истории»).
 */
export const pastTimesOf = (exercise: Recording, rows: readonly PastSet[]): PastTimes =>
  bestAndLastOf(exercise, doneCardsOf(exercise, rows).map(timeOf));

/** An exercise of a workout of a program: its row there, and all the rows that workout has now. */
export type ProgramPlace = {
  readonly rowId: string;
  readonly rowIds: readonly string[];
};

/**
 * The same of the exercise of `key` (exerciseKeyOf) in a workout of a program, from every set of the workouts that were
 * started from it (requirements 3.2). The exercise may stand there twice, and in one past workout too: a card that was
 * made of another row of that workout is a time of that one. Of the others the time is the card made of this row, or
 * the one that stands first: the exercise was put in there by hand, or its row was made anew.
 */
export const pastTimesInProgram = (
  key: string,
  exercise: Recording,
  { rowId, rowIds }: ProgramPlace,
  rows: readonly PastSet[],
): PastTimes => {
  const isOfAnother = ({ programExerciseId }: PastSet['card']) =>
    programExerciseId !== null && programExerciseId !== rowId && rowIds.includes(programExerciseId);
  const own = rows.filter(({ card }) => exerciseKeyOf(card) === key && !isOfAnother(card));
  const chosen = new Map<string, DoneCard>();
  for (const done of doneCardsOf(exercise, own)) {
    const { workoutId, programExerciseId } = done.card;
    if (!chosen.has(workoutId) || programExerciseId === rowId) chosen.set(workoutId, done);
  }
  // A key that is set again keeps its place, so they still go from the later to the earlier.
  return bestAndLastOf(exercise, [...chosen.values()].map(timeOf));
};

/** The day each workout of a program was last done, from all the days it was, by its id. */
export const lastDaysOf = (days: readonly DayInProgram[]): ReadonlyMap<string, string> => {
  const last = new Map<string, string>();
  for (const { programWorkoutId, localDay } of [...days].sort(laterDayFirst)) {
    if (!last.has(programWorkoutId)) last.set(programWorkoutId, localDay);
  }
  return last;
};

/** The sets of a time at their places; null: the set there was not done. */
export const setsInPlaces = <S extends Pick<TimeSet, 'position'>>(
  sets: readonly S[],
): readonly (S | null)[] => {
  const byPlace = new Map(sets.map((set) => [set.position, set]));
  return Array.from(
    { length: Math.max(-1, ...byPlace.keys()) + 1 },
    (_, at) => byPlace.get(at) ?? null,
  );
};
