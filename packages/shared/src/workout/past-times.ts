import { plannedFieldsOf, type Recording, SET_FIELDS } from '../exercise/exercise-type';
import { strongestOf } from '../exercise/main-measure';
import { inPlaceOrder } from '../exercise/place-order';
import { withCountedReps } from '../exercise/sides';
import type { GivenValues } from '../model/exercise';
import type { NumbersFrom } from '../model/exercise-constants';
import { exerciseKeyOf, NAMED_EXERCISE_FIELDS } from '../model/named-exercise';
import { TABLE_NAME } from '../model/row-change-tables';
import type { Workout, WorkoutExercise, WorkoutSet } from '../model/workout';
import { hasDoneWorkingSet, isDone, withUnits } from './card-sets';
import { warmUpsOf, workingSetsOf } from './set-kinds';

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
  'isWarmUp',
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

/** A done set as it was recorded, and its place among those of its kind in its card. */
export type TimeSet = GivenValues & { readonly position: number };

/** One time an exercise was done: with a warm-up alone it was not. */
export type PastTime = {
  /** The day of the workout. */
  readonly localDay: string;
  /** Its done working sets, in their order; there is one. */
  readonly sets: readonly TimeSet[];
};

export type PastTimes = Readonly<Record<NumbersFrom, PastTime | null>> & {
  /**
   * The warm-up of today (requirements «5.2а»): the done warm-ups of the last workout, which may be another one than that of
   * the numbers. None: there was none then.
   */
  readonly warmUp: readonly TimeSet[];
};

/** Of an exercise that was never done. */
export const NO_PAST_TIMES: PastTimes = { best: null, last: null, warmUp: [] };

type Card = Pick<PastSet, 'workout' | 'card'>;
/** A card with a done set of either kind, and those of it. */
type DoneCard = Card & { readonly sets: readonly PastSet['set'][] };

/** A day one of the workouts of a program was done, by the id of that one there. */
export type DayInProgram = Pick<Workout, 'localDay'> & { readonly programWorkoutId: string };

/** Days and instants compare as their texts do. */
const compare = (a: string, b: string): number => (a === b ? 0 : a < b ? -1 : 1);

/** The order of the days things were done on. */
export const laterDayFirst = (a: Pick<Workout, 'localDay'>, b: Pick<Workout, 'localDay'>): number =>
  compare(b.localDay, a.localDay);

const laterWorkoutFirst = (a: Card, b: Card): number =>
  laterDayFirst(a.workout, b.workout) || compare(b.workout.startedAt, a.workout.startedAt);

/** A later workout goes first, and in one workout the card that stands first. */
const latestFirst = (a: Card, b: Card): number =>
  laterWorkoutFirst(a, b) || inPlaceOrder(a.card, b.card);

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

const timeSetsOf = ({ card }: Card, sets: readonly PastSet['set'][]): readonly TimeSet[] =>
  [...sets].sort(inPlaceOrder).map((set) => ({ ...withUnits(card, set), position: set.position }));

const hasWorkingSet = ({ sets }: DoneCard): boolean => hasDoneWorkingSet(sets);

const timeOf = (done: DoneCard): PastTime => ({
  localDay: done.workout.localDay,
  sets: timeSetsOf(done, workingSetsOf(done.sets)),
});

const warmUpOf = (done: DoneCard | undefined): readonly TimeSet[] =>
  done === undefined ? [] : timeSetsOf(done, warmUpsOf(done.sets));

/** Whether a set of the time has a number the exercise records now. */
const saysSomething =
  (exercise: Recording) =>
  ({ sets }: PastTime): boolean =>
    sets
      .map(withCountedReps)
      .some((set) => plannedFieldsOf(exercise).some((field) => set[field] !== null));

/**
 * The best and the last of `times`, the later of which go first. The best has the strongest set of them all
 * (strongestOf, which also decides by these times alone whether a set with help counts), and of equal ones it is the
 * later; there is none when no set has the main measure. The last has at least one number the exercise records now.
 */
const bestAndLastOf = (
  exercise: Recording,
  times: readonly PastTime[],
): Omit<PastTimes, 'warmUp'> => {
  const strongest = strongestOf(
    exercise,
    times.flatMap(({ sets }) => sets),
  );
  return {
    best: times.find(({ sets }) => sets.some((set) => set === strongest)) ?? null,
    last: times.find(saysSomething(exercise)) ?? null,
  };
};

/**
 * The best and the last time of an exercise, from every set of it in the history, and the warm-up of the last workout it
 * has a done set in. A time under another type is none of them (requirements 3.2 «Тип в истории»).
 */
export const pastTimesOf = (exercise: Recording, rows: readonly PastSet[]): PastTimes => {
  const cards = doneCardsOf(exercise, rows);
  return {
    ...bestAndLastOf(exercise, cards.filter(hasWorkingSet).map(timeOf)),
    warmUp: warmUpOf(cards[0]),
  };
};

/** An exercise of a workout of a program: its row there, and all the rows that workout has now. */
export type ProgramPlace = {
  readonly rowId: string;
  readonly rowIds: readonly string[];
};

/**
 * Of each workout the card that is meant by a row of the program, from the later to the earlier: the one made of this
 * row, or the one that stands first, when the exercise was put in there by hand or its row was made anew.
 */
const oneOfEachWorkout = (rowId: string, cards: readonly DoneCard[]): readonly DoneCard[] => {
  const chosen = new Map<string, DoneCard>();
  for (const done of cards) {
    const { workoutId, programExerciseId } = done.card;
    if (!chosen.has(workoutId) || programExerciseId === rowId) chosen.set(workoutId, done);
  }
  // A key that is set again keeps its place.
  return [...chosen.values()];
};

/**
 * The same of the exercise of `key` (exerciseKeyOf) in a workout of a program, from every set of the workouts that were
 * started from it (requirements 3.2). The exercise may stand there twice, and in one past workout too: a card that was
 * made of another row of that workout is a time of that one, and of the others oneOfEachWorkout says which is meant. The
 * numbers skip a workout in which the exercise was not done; the warm-up is that of the last one, or none
 * (requirements «5.2а»).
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
  const cards = doneCardsOf(exercise, own);
  const times = oneOfEachWorkout(rowId, cards.filter(hasWorkingSet)).map(timeOf);
  const [first, ...others] = rows;
  const last = others.reduce(
    (latest, row) => (laterWorkoutFirst(row, latest ?? row) < 0 ? row : latest),
    first,
  );
  const ofLast = cards.filter(({ card }) => card.workoutId === last?.card.workoutId);
  return {
    ...bestAndLastOf(exercise, times),
    warmUp: warmUpOf(oneOfEachWorkout(rowId, ofLast)[0]),
  };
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
