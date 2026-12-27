import type { SetsProgress } from '@tally/shared/i18n';
import {
  type CurrentTimer,
  isRestTimer,
  isSetTimer,
  type RestTimer,
  type SetTimer,
  type WorkoutExercise,
  type WorkoutSet,
} from '@tally/shared/model';
import {
  begunCard,
  type Block,
  blocksOf,
  blockWith,
  cardOfTimer,
  doneCount,
  hasDoneSet,
  hasOtherToDo,
  isCardLocked,
  isDone,
  nextZeroAt,
  openingCard,
  openingSet,
  type RestRules,
  restBeganAt,
  runningSetIdOf,
  setLedTo,
  type TimedCard,
  type TimedRun,
  timedRunOf,
  type TimerPlan,
  timerPlan,
  type TurnCard,
} from '@tally/shared/workout';

import type { AppState } from '@/lib/store/app-state';

// What the screens of a workout read of the store. A selector of a component returns a stored row or a
// primitive; the lists are for a gesture, or for the hook that compares them.

const NO_IDS: readonly string[] = [];

/** The cards of a workout in their order. */
export const selectCardIds = (state: AppState, workoutId: string): readonly string[] =>
  state.workoutExerciseIds[workoutId] ?? NO_IDS;

export const selectCard = (state: AppState, id: string): WorkoutExercise | undefined =>
  state.workoutExercises[id];

/** The cards themselves; a new list each time. */
const readCards = (state: AppState, workoutId: string): readonly WorkoutExercise[] =>
  selectCardIds(state, workoutId).flatMap((id) => selectCard(state, id) ?? []);

/** The exercises a card is done in turns with, itself too (requirements 5.6); a new list each time. */
const readBlock = (
  state: AppState,
  { id, workoutId }: Pick<WorkoutExercise, 'id' | 'workoutId'>,
): Block<WorkoutExercise> => blockWith(blocksOf(readCards(state, workoutId)), id);

/** The sets of a card in their order; a new list each time. */
export const readSets = (state: AppState, cardId: string): readonly WorkoutSet[] =>
  (state.workoutSetIds[cardId] ?? NO_IDS).flatMap((id) => state.workoutSets[id] ?? []);

export const progressOf = (sets: readonly WorkoutSet[]): SetsProgress => ({
  done: doneCount(sets),
  count: sets.length,
});

/** Of the running workout: the store holds the sets of no other. */
const allSets = (state: AppState): readonly WorkoutSet[] => Object.values(state.workoutSets);

export const readWorkoutProgress = (state: AppState): SetsProgress => progressOf(allSets(state));

/** Whether the running workout can be finished; otherwise it can be cancelled. */
export const selectCanFinish = (state: AppState): boolean => hasDoneSet(allSets(state));

/** The cards of a workout as their turns are counted; a new list each time. */
export const readTurnCards = (state: AppState, workoutId: string): readonly TurnCard[] =>
  readCards(state, workoutId).map(({ id, isWithPrevious }) => ({
    id,
    isWithPrevious,
    sets: readSets(state, id),
  }));

/** The card whose timer runs, of its rest or of its set. */
export const selectTimedId = ({ currentTimer, workoutSets }: AppState): string | null =>
  cardOfTimer(currentTimer, (id) => workoutSets[id]);

/** Whether a card is only to be looked at while the timer runs. */
export const selectIsLocked = (state: AppState, cardId: string): boolean => {
  const card = selectCard(state, cardId);
  if (card === undefined) return false;
  return isCardLocked(readCards(state, card.workoutId), cardId, selectTimedId(state));
};

/** The set that runs. */
export const selectRunningSetId = ({ currentTimer }: AppState): string | null =>
  runningSetIdOf(currentTimer);

/** The row of it. */
export const selectRunningSet = (state: AppState): WorkoutSet | undefined =>
  state.workoutSets[selectRunningSetId(state) ?? ''];

/** The timer of that set; null: the set does not run. */
export const selectTimerOfSet = ({ currentTimer }: AppState, setId: string): SetTimer | null =>
  isSetTimer(currentTimer) && currentTimer.setId === setId ? currentTimer : null;

export type RunningSet = {
  readonly card: WorkoutExercise;
  readonly set: WorkoutSet;
  readonly run: TimedRun;
};

/** The set that runs with its card, for a gesture; null: none does. */
export const readRunningSet = (state: AppState): RunningSet | null => {
  const set = selectRunningSet(state);
  const card = state.workoutExercises[set?.workoutExerciseId ?? ''];
  if (set === undefined || card === undefined) return null;
  const run = timedRunOf(state.currentTimer, set, card);
  return run && { card, set, run };
};

type RunningTimer = TimedCard & {
  readonly timer: CurrentTimer;
  readonly rules: RestRules;
};

/** The timer that runs, of a rest or of a set, with what decides how it goes on; null: none does. */
export const readRunningTimer = (state: AppState): RunningTimer | null => {
  const { currentTimer: timer, settings } = state;
  const card = state.workoutExercises[selectTimedId(state) ?? ''];
  if (timer === null || card === undefined) return null;
  return {
    timer,
    card,
    sets: readSets(state, card.id),
    block: readBlock(state, card).map((one) => ({ ...one, sets: readSets(state, one.id) })),
    rules: {
      isRestOn: settings?.restTimerEnabled === true,
      hasOtherToDo: () => hasOtherToDo(allSets(state), card.id),
    },
  };
};

/** When something is to be written of the timer by itself; null: only a gesture ends it. */
export const selectZeroAt = (state: AppState): string | null => {
  const running = readRunningTimer(state);
  return running && nextZeroAt(running.timer, running);
};

/** Whether the next set begins by itself at the end of the rest that runs. */
export const selectLeadsOn = (state: AppState): boolean => {
  const running = readRunningTimer(state);
  if (running === null || !isRestTimer(running.timer)) return false;
  return setLedTo(running.timer, running) !== null;
};

/** How many sets the exercise has whose timer runs. */
export const selectCountOfTimed = (state: AppState): number =>
  readSets(state, selectTimedId(state) ?? '').length;

/** What the phone signals of the timer, and what its line says; a new object each time. */
export const readTimerPlan = (state: AppState): TimerPlan | null => {
  const running = readRunningTimer(state);
  return running && timerPlan(running.timer, running, running.rules);
};

/**
 * The open card: the one that was opened, while the workout has it; otherwise the one whose set runs, and
 * without one the one the workout opens at.
 */
export const selectOpenCardId = (
  state: AppState,
  workoutId: string,
  openedId: string | null,
): string | null => {
  if (openedId !== null && selectCardIds(state, workoutId).includes(openedId)) return openedId;
  return readRunningSet(state)?.card.id ?? openingCard(readTurnCards(state, workoutId));
};

/** The set a card was opened or left at, while the card has it. */
const openedSetOf = (
  state: AppState,
  cardId: string,
  openedSetId: string | null,
): WorkoutSet | undefined => readSets(state, cardId).find(({ id }) => id === openedSetId);

/**
 * The set a card is open at: the one it was opened or left at, done or not; otherwise the one that runs in it,
 * and without one the one it opens at. Null: every set of it is done, and none was opened.
 */
export const selectOpenSetId = (
  state: AppState,
  workoutId: string,
  cardId: string | null,
  openedSetId: string | null,
): string | null => {
  if (cardId === null) return null;
  const opened =
    openedSetOf(state, cardId, openedSetId) ??
    openedSetOf(state, cardId, selectRunningSetId(state));
  return opened?.id ?? openingSet(readTurnCards(state, workoutId), cardId);
};

/**
 * The set of a card to go on with: the one it is open at, or, while that one is only being corrected, the one
 * it would open at. Null: every set of it is done.
 */
export const readSetToDo = (
  state: AppState,
  workoutId: string,
  cardId: string,
  openedSetId: string | null,
): string | null => {
  const opened = openedSetOf(state, cardId, openedSetId);
  if (opened !== undefined && !isDone(opened)) return opened.id;
  return openingSet(readTurnCards(state, workoutId), cardId);
};

/** The rest that runs. */
export const selectRunningRest = ({ currentTimer }: AppState): RestTimer | null =>
  isRestTimer(currentTimer) ? currentTimer : null;

/** When that rest began. */
export const selectRestBeganAt = (state: AppState): string | null =>
  restBeganAt(selectRunningRest(state), (id) => state.workoutSets[id]);

/** The card whose rest runs. */
export const selectRestingId = (state: AppState): string | null =>
  cardOfTimer(selectRunningRest(state), (id) => state.workoutSets[id]);

/** Another exercise that is begun and not finished. */
export const selectBegunId = (state: AppState, workoutId: string, openId: string): string | null =>
  begunCard(readTurnCards(state, workoutId), openId);
