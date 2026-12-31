import type { SetsProgress } from '@setvik/shared/i18n';
import {
  isRestTimer,
  isSetTimer,
  type RestTimer,
  type SetTimer,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import {
  type AskedAbout,
  begunCard,
  type Block,
  blocksOf,
  blockWith,
  canFinishLeft,
  cardOfTimer,
  doneCount,
  type Forgotten,
  forgottenOf,
  hasDoneSet,
  hasOtherToDo,
  isCardLocked,
  isDone,
  isRestOfRound,
  isStillAsked,
  nextZeroAt,
  recordedIfLeft,
  openingCard,
  openingSet,
  restBeganAt,
  roundsLeft,
  runningSetIdOf,
  type RunningTimer,
  setLedTo,
  setPlaceOf,
  supersetWith,
  type TimedRun,
  timedRunOf,
  type TimerPlan,
  timerPlan,
  type Turn,
  type TurnCard,
  turnCardsOf,
  turnInBlock,
  type WhatRuns,
  whatRunsOf,
  workingSetsOf,
} from '@setvik/shared/workout';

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
export const readCards = (state: AppState, workoutId: string): readonly WorkoutExercise[] =>
  selectCardIds(state, workoutId).flatMap((id) => selectCard(state, id) ?? []);

/** The exercises a card is done in turns with, itself too (requirements 5.6); a new list each time. */
const readBlock = (
  state: AppState,
  { id, workoutId }: Pick<WorkoutExercise, 'id' | 'workoutId'>,
): Block<WorkoutExercise> => blockWith(readBlocks(state, workoutId), id);

/** The cards of a workout as they are done in turns; new lists each time. */
export const readBlocks = (state: AppState, workoutId: string): readonly Block<WorkoutExercise>[] =>
  blocksOf(readCards(state, workoutId));

/** The exercises of the superset a card is in, itself too, in their order; none of one that stands alone. */
export const readSuperset = (state: AppState, cardId: string): readonly WorkoutExercise[] => {
  const card = selectCard(state, cardId);
  return card === undefined ? [] : supersetWith(readBlocks(state, card.workoutId), cardId);
};

/** The sets of a card in their order; a new list each time. */
export const readSets = (state: AppState, cardId: string): readonly WorkoutSet[] =>
  (state.workoutSetIds[cardId] ?? NO_IDS).flatMap((id) => state.workoutSets[id] ?? []);

/** How far the working sets are done: «Сделано 4 из 17» counts no warm-up. */
export const progressOf = (sets: readonly WorkoutSet[]): SetsProgress => ({
  done: doneCount(sets),
  count: workingSetsOf(sets).length,
});

/** Of the running workout: the store holds the sets of no other. */
const allSets = (state: AppState): readonly WorkoutSet[] => Object.values(state.workoutSets);

export const readWorkoutProgress = (state: AppState): SetsProgress => progressOf(allSets(state));

/** Whether the running workout can be finished, a done warm-up will do; otherwise it can be cancelled. */
export const selectCanFinish = (state: AppState): boolean => hasDoneSet(allSets(state));

/** Whether what is done in the running workout is what a program starts with the next time: its workout is still there. */
export const selectIsOfProgram = ({ runningWorkout, programWorkouts }: AppState): boolean =>
  (runningWorkout?.programWorkoutId ?? '') in programWorkouts;

/** Whether the running workout is still to begin: no set of it is done, and none runs (requirements 5.2). */
export const selectIsToBegin = (state: AppState): boolean =>
  !hasDoneSet(allSets(state)) && selectRunningSetId(state) === null;

/** The cards of a workout as their turns are counted; a new list each time. */
export const readTurnCards = (state: AppState, workoutId: string): readonly TurnCard[] =>
  turnCardsOf(
    readCards(state, workoutId).map((card) => ({ ...card, sets: readSets(state, card.id) })),
    {
      restSetIds: [selectRunningRest(state), state.endedRest].flatMap((rest) => rest?.setId ?? []),
      sets: allSets(state),
    },
  );

/** The card whose timer runs, of its rest or of its set. */
export const selectTimedId = ({ currentTimer, workoutSets }: AppState): string | null =>
  cardOfTimer(currentTimer, (id) => workoutSets[id]);

/** Whether a card is only to be looked at while the timer runs. */
export const selectIsLocked = (state: AppState, cardId: string): boolean => {
  const card = selectCard(state, cardId);
  if (card === undefined) return false;
  return isCardLocked(readCards(state, card.workoutId), cardId, selectTimedId(state));
};

/** How many rounds are left of the superset that begins with a card. */
export const selectRoundsLeft = (state: AppState, cardId: string): number =>
  roundsLeft(readSuperset(state, cardId).map(({ id }) => ({ sets: readSets(state, id) })));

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

/** What runs in the workout, a rest or a set. */
export const readWhatRuns = (state: AppState): WhatRuns =>
  whatRunsOf(state.currentTimer, readRunningTimer(state) ?? undefined);

/** What the phone is told ahead of the running workout, in case nobody touches it again; null: nothing. */
export const readForgotten = (state: AppState): Forgotten | null => {
  const { runningWorkout } = state;
  return runningWorkout && forgottenOf(runningWorkout, allSets(state), readRunningTimer(state));
};

/** Whether a button of its question still answers it at `at`. */
export const selectIsStillAsked = (state: AppState, about: AskedAbout, at: string): boolean =>
  isStillAsked(about, state.runningWorkout, readWhatRuns(state), at);

/** The time the set that still runs is recorded with when a workout the user had left is finished; null: none is. */
export const selectTimeIfLeft = (state: AppState): number | null =>
  recordedIfLeft(readWhatRuns(state))?.timeSec ?? null;

/** Whether there is something to finish in a workout the user had left; otherwise it can be cancelled. */
export const selectCanFinishLeft = (state: AppState): boolean =>
  canFinishLeft(readWhatRuns(state), allSets(state));

/** When something is to be written of the timer by itself; null: only a gesture ends it. */
export const selectZeroAt = (state: AppState): string | null => {
  const running = readRunningTimer(state);
  return running && nextZeroAt(running.timer, running);
};

/** Whether a 0 has come by `now`, in ms, and what follows it is not written yet (useTimerZero). */
export const selectIsZeroUnwritten = (state: AppState, now: number): boolean => {
  const zeroAt = selectZeroAt(state);
  return zeroAt !== null && Date.parse(zeroAt) <= now;
};

/** Whether the next set begins by itself at the end of the rest that runs. */
export const selectLeadsOn = (state: AppState): boolean => {
  const running = readRunningTimer(state);
  if (running === null || !isRestTimer(running.timer)) return false;
  return setLedTo(running.timer, running) !== null;
};

/** The set the timer that runs is of, or follows. */
const selectTimedSet = ({ currentTimer, workoutSets }: AppState): WorkoutSet | undefined =>
  workoutSets[currentTimer?.setId ?? ''];

/** How many sets of its kind the exercise has whose timer runs. */
export const selectCountOfTimed = (state: AppState): number => {
  const set = selectTimedSet(state);
  if (set === undefined) return 0;
  return setPlaceOf(readSets(state, set.workoutExerciseId), set.id)?.count ?? 0;
};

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

/**
 * Where the superset of a card opens (requirements 5.6): at its set that runs, and without one at the set whose
 * turn it is. Null: it stands alone, or every set of the superset is done.
 */
export const readTurnToOpen = (state: AppState, cardId: string): Turn | null => {
  const superset = readSuperset(state, cardId);
  const [first] = superset;
  if (first === undefined) return null;
  const running = readRunningSet(state);
  if (running !== null && superset.some(({ id }) => id === running.card.id))
    return { cardId: running.card.id, setId: running.set.id };
  return turnInBlock(readTurnCards(state, first.workoutId), cardId);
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

/** The set that rest follows, which names it; null: none runs. */
export const selectRestingSetId = (state: AppState): string | null =>
  selectRunningRest(state)?.setId ?? null;

/** When that rest began. */
export const selectRestBeganAt = (state: AppState): string | null =>
  restBeganAt(selectRunningRest(state), (id) => state.workoutSets[id]);

/** The card whose rest runs. */
export const selectRestingId = (state: AppState): string | null =>
  cardOfTimer(selectRunningRest(state), (id) => state.workoutSets[id]);

/** Whether the rest that runs is the one after a round of a superset, or the set that runs is of a round. */
export const selectIsTimedInRound = (state: AppState): boolean => {
  const set = selectTimedSet(state);
  return set !== undefined && isRestOfRound(readSuperset(state, set.workoutExerciseId), set);
};

/** Another exercise that is begun and not finished. */
export const selectBegunId = (state: AppState, workoutId: string, openId: string): string | null =>
  begunCard(readTurnCards(state, workoutId), openId);
