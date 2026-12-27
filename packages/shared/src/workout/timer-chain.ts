import {
  type CurrentTimer,
  isRestTimer,
  type RestTimer,
  type SetTimer,
} from '../model/current-timer';
import { SET_TIMER_MODE } from '../model/exercise-constants';
import { NO_REST_BEFORE, type WorkoutExercise, type WorkoutSet } from '../model/workout';
import { hasSetToDo, setsOnDone, withChangedSets } from './card-sets';
import { restAfter } from './rest';
import { canBeStarted, endsByTimerAt, setBegun, timedRunOf } from './timed-set';
import { openingSet } from './turns';

// How «По таймеру» goes on by itself (requirements 5.4): what follows the end of a set and of a rest. The
// commands write one step of it, and the signals are told of all the steps to come (timer-signals.ts).

/** A card with its sets in their order. */
export type TimedCard = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
};

/**
 * The set that begins by itself at the end of a rest of the card; null: the rest is an ordinary one, and the
 * set waits for «Старт». Asked now and not when the rest began: the mode is switched, sets come and go.
 */
export const setLedTo = (
  { goesOn }: Pick<RestTimer, 'goesOn'>,
  { card, sets }: TimedCard,
): WorkoutSet | null => {
  if (!goesOn || card.timerMode !== SET_TIMER_MODE.Planned) return null;
  const nextId = openingSet([{ id: card.id, sets }], card.id);
  return sets.find((set) => set.id === nextId && canBeStarted(set)) ?? null;
};

/** The timer of a set that began by itself: at `startsAt`, without a preparation. */
export const setInChain = (setId: string, startsAt: string): SetTimer =>
  setBegun(setId, startsAt, true);

/** What a rest after a set depends on beside its card. */
export type RestRules = {
  /** «Таймер отдыха». */
  readonly isRestOn: boolean;
  /** Whether another exercise of the workout has a set to do. */
  readonly hasOtherToDo: () => boolean;
};

/** Whether another exercise than the card has a set to do; `sets`: those of the whole workout. */
export const hasOtherToDo = (sets: readonly WorkoutSet[], cardId: string): boolean =>
  hasSetToDo(sets.filter(({ workoutExerciseId }) => workoutExerciseId !== cardId));

type SetOver = { readonly setId: string; readonly doneAt: string; readonly goesOn: boolean };

/**
 * The timer after a set that was done, which the sets say already: a rest, while «Таймер отдыха» is on and a
 * set of the workout is to be done. With a planned rest of none «По таймеру» begins the next set at once.
 */
export const timerAfterSet = (
  { setId, doneAt, goesOn }: SetOver,
  of: TimedCard,
  rules: RestRules,
): CurrentTimer | null => {
  if (!rules.isRestOn) return null;
  const rest = restAfter(setId, doneAt, of.card.restSec);
  if (rest === null) {
    const next = setLedTo({ goesOn }, of);
    return next && setInChain(next.id, doneAt);
  }
  if (hasSetToDo(of.sets)) return { ...rest, goesOn };
  return rules.hasOtherToDo() ? rest : null;
};

/** When something happens by itself; null: only a gesture ends the timer. */
export const nextZeroAt = (timer: CurrentTimer | null, of: TimedCard): string | null => {
  // At the end of an ordinary rest too the chain is over: nothing brings it back but «Старт».
  if (isRestTimer(timer)) return timer.goesOn ? timer.restEndsAt : null;
  const set = of.sets.find(({ id }) => id === timer?.setId);
  const run = set && timedRunOf(timer, set, of.card);
  return run ? endsByTimerAt(run) : null;
};

/** What a chain has come to: the sets as they are then, and the timer that runs then. */
export type ChainStep = {
  readonly timer: CurrentTimer | null;
  readonly sets: readonly WorkoutSet[];
};

/** What follows by itself at the 0 of the timer; null: nothing does. */
export const stepOfChain = (
  timer: CurrentTimer,
  of: TimedCard,
  rules: RestRules,
): ChainStep | null => {
  if (isRestTimer(timer)) {
    const next = setLedTo(timer, of);
    return next && { timer: setInChain(next.id, timer.restEndsAt), sets: of.sets };
  }
  const set = of.sets.find(({ id }) => id === timer.setId);
  const run = set && timedRunOf(timer, set, of.card);
  const doneAt = run && endsByTimerAt(run);
  if (!set || !run || !doneAt) return null;
  const done = { ...NO_REST_BEFORE, doneAt, timeSec: run.plannedSec };
  const sets = withChangedSets(of.sets, setsOnDone(of.card, of.sets, set, done));
  const over = { setId: set.id, doneAt, goesOn: timer.goesOn };
  return { timer: timerAfterSet(over, { ...of, sets }, rules), sets };
};
