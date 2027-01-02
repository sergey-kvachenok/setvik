import { setsShown, type ShownIn } from '../exercise/exercise-form';
import { picked } from '../exercise/exercise-parts';
import { stepInUse } from '../exercise/exercise-settings';
import {
  type CardRecording,
  hasSides,
  isWeightAdded,
  mayRecord,
  type Recording,
  type SetField,
  SET_FIELDS,
  setFieldsOf,
} from '../exercise/exercise-type';
import { allowedSets } from '../exercise/recorded-form';
import { countedReps, inSidesOf } from '../exercise/sides';
import { distanceIn, hasRoomForSet, isOnlySet, weightIn } from '../exercise/set-editor';
import type { GivenValues, SetNumbers, SetValues, SideReps } from '../model/exercise';
import { SIDES } from '../model/exercise-constants';
import type { CardSettings, SetDone, WorkoutSet } from '../model/workout';
import { workingSetsOf } from './set-kinds';
import { laterOf } from './stored-times';

// The sets of a card (requirements 5.2). The numbers of a set are in the units of its card.

/** The numbers of a set, and nothing else it holds. */
export const setNumbersOf = (set: SetNumbers): SetNumbers =>
  // SET_FIELDS names every field of SetNumbers.
  picked<SetNumbers>(set, SET_FIELDS) as SetNumbers;

/** The numbers with the units the card says they are in. */
export const withUnits = (
  { weightUnit, distanceUnit }: Pick<CardSettings, 'weightUnit' | 'distanceUnit'>,
  { weight, distance, reps, repsLeft, repsRight, timeSec }: SetNumbers,
): SetValues & SideReps => ({
  ...weightIn(weight, weightUnit),
  ...distanceIn(distance, distanceUnit),
  reps,
  repsLeft,
  repsRight,
  timeSec,
});

/** The units a card shows its numbers in, a weight by the step in use. */
export const unitsOfCard = (card: CardSettings): ShownIn => ({
  weightUnit: card.weightUnit,
  weightStep: stepInUse(card),
  distanceUnit: card.distanceUnit,
});

/** Numbers recorded at any time as the card shows them. */
export const readInCard = <S extends SetValues>(
  card: CardSettings,
  sets: readonly S[],
): readonly S[] => setsShown(card, sets, unitsOfCard(card));

/**
 * The numbers a set of the card takes from a plan or from any time: only what it records, in its units, and the
 * repetitions as its sides are (requirements «5.2б» «Настройку переключили»).
 */
export const takenInCard = <S extends GivenValues>(
  card: CardSettings,
  sets: readonly S[],
): readonly (S & SideReps)[] =>
  readInCard(
    card,
    allowedSets(
      card,
      sets.map((set) => inSidesOf(card, set)),
    ),
  );

/**
 * The card as the set of it is recorded (requirements «5.2б» «Каждый подход хранит свою запись сам»): a done set keeps the
 * kind of repetitions it has, and one not done has the sides of the card. Whoever asks what a set records, or shows it,
 * asks with this card, and of an edit with the set as it was before it.
 */
export const cardOfSet = <C extends CardRecording>(
  card: C,
  set: SideReps & Pick<WorkoutSet, 'isDone'>,
): C =>
  isDone(set) && hasSides(card)
    ? { ...card, sides: set.repsLeft === null ? SIDES.Together : SIDES.Apart }
    : card;

/** Whether a done set has no repetitions where its exercise records them, so that nothing says in which kind it is. */
export const isDoneWithoutReps = (
  exercise: Recording,
  set: Pick<SetNumbers, 'reps' | keyof SideReps> & Pick<WorkoutSet, 'isDone'>,
): boolean => isDone(set) && hasSides(exercise) && countedReps(set) === null;

/** Whether a set of the card may hold the numbers. */
export const mayHold = (card: CardSettings, numbers: SetNumbers): boolean =>
  SET_FIELDS.every((field) => mayRecord(card, withUnits(card, numbers), field));

/** The numbers a set is done with: an added weight left empty is «without weight», which is 0. */
const numbersDone = (card: CardRecording, numbers: SetNumbers): SetNumbers => ({
  ...setNumbersOf(numbers),
  weight: numbers.weight ?? (isWeightAdded(card) ? 0 : null),
});

/** Whether a set with the numbers can be done: every number the exercise records is there. */
export const canBeDone = (card: CardRecording, numbers: SetNumbers): boolean => {
  const done = numbersDone(card, numbers);
  return setFieldsOf(card).every((field) => done[field] !== null);
};

/**
 * The numbers of a set after some of them changed. A done set loses none it has: null when it would, and an
 * added weight that is emptied is recorded as at «Готово». One the timer ended before its distance or its
 * repetitions were entered keeps them empty until they are.
 */
export const editedNumbers = (
  card: CardRecording,
  set: SetNumbers & Pick<WorkoutSet, 'isDone'>,
  changed: Partial<SetNumbers>,
): SetNumbers | null => {
  const numbers = { ...setNumbersOf(set), ...changed };
  if (!isDone(set)) return numbers;
  const done = numbersDone(card, numbers);
  const isLost = (field: SetField) => done[field] === null && set[field] !== null;
  return setFieldsOf(card).some(isLost) ? null : done;
};

/** Whether the field of the set may not be emptied: a done one loses no number it has (editedNumbers). */
export const isNumberKept = (card: CardRecording, set: WorkoutSet, field: SetField): boolean =>
  editedNumbers(cardOfSet(card, set), set, { [field]: null }) === null;

/** What says that a set is done: the one rule of the code and the queries. */
export const DONE_SET = { field: 'isDone', is: true } as const satisfies {
  readonly field: keyof WorkoutSet;
  readonly is: boolean;
};

export const isDone = (set: Pick<WorkoutSet, typeof DONE_SET.field>): boolean =>
  set[DONE_SET.field] === DONE_SET.is;

/** How many of the working sets are done. */
export const doneCount = (sets: readonly Pick<WorkoutSet, 'isDone' | 'isWarmUp'>[]): number =>
  workingSetsOf(sets).filter(isDone).length;

/** Whether a workout with the sets of all its cards can be finished; until then it can be cancelled. A warm-up will do. */
export const hasDoneSet = (sets: readonly Pick<WorkoutSet, 'isDone'>[]): boolean =>
  sets.some(isDone);

/** Whether an exercise is begun: its warm-up says nothing of that. */
export const hasDoneWorkingSet = (
  sets: readonly Pick<WorkoutSet, 'isDone' | 'isWarmUp'>[],
): boolean => hasDoneSet(workingSetsOf(sets));

/** Whether a set of the card may not be deleted: it is the only working one. */
export const isOnlyWorkingSet = (
  sets: readonly Pick<WorkoutSet, 'isWarmUp'>[],
  { isWarmUp }: Pick<WorkoutSet, 'isWarmUp'>,
): boolean => !isWarmUp && isOnlySet(workingSetsOf(sets));

/** Whether one more done set may join a card of the history: one that was not done gives its place up to it. */
export const hasRoomForDoneSet = (sets: readonly WorkoutSet[]): boolean =>
  hasRoomForSet(workingSetsOf(sets).filter(isDone));

/** When the last of them was done; null: none is, or it is not known of any. */
export const lastDoneAt = (sets: readonly Pick<WorkoutSet, 'doneAt'>[]): string | null =>
  sets
    .flatMap(({ doneAt }) => doneAt ?? [])
    .reduce<string | null>(
      (last, doneAt) => (last === null ? doneAt : laterOf(last, doneAt)),
      null,
    );

/** Whether one of the sets is still to be done. */
export const hasSetToDo = (sets: readonly Pick<WorkoutSet, 'isDone'>[]): boolean =>
  !sets.every(isDone);

/** Whether every set of a card is done; a card without sets is not. */
export const isCardDone = (sets: readonly Pick<WorkoutSet, 'isDone'>[]): boolean =>
  sets.length > 0 && !hasSetToDo(sets);

/** The sets with the changed ones in their places. */
export const withChangedSets = (
  sets: readonly WorkoutSet[],
  changed: readonly WorkoutSet[],
): readonly WorkoutSet[] => sets.map((set) => changed.find(({ id }) => id === set.id) ?? set);

/**
 * The sets that change when `set` of the card is done (requirements 5.2): that one, and the later ones that
 * are not done and have nothing where it has a number. An added weight nobody entered passes on to none, and neither does
 * anything of a warm-up.
 * `sets` are those of the card in order; `done` is what the set keeps of being done, with the time it took
 * when it was timed: the planned one is what passes on.
 */
export const setsOnDone = (
  card: CardRecording,
  sets: readonly WorkoutSet[],
  set: WorkoutSet,
  done: SetDone & { readonly timeSec?: number },
): readonly WorkoutSet[] => {
  const entered = SET_FIELDS.filter((field) => set[field] !== null);
  const later = set.isWarmUp ? [] : sets.slice(sets.findIndex(({ id }) => id === set.id) + 1);
  return [
    { ...set, ...numbersDone(card, set), ...done, isDone: true },
    ...later.flatMap((one) => {
      const passed = isDone(one) ? [] : entered.filter((field) => one[field] === null);
      return passed.length === 0 ? [] : [{ ...one, ...picked<SetNumbers>(set, passed) }];
    }),
  ];
};
