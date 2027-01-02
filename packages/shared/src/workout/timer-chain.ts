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
import { type Block, isRestAfterWarmUp, isRestOfRound, isRoundOver, isSuperset } from './superset';
import { canBeStarted, doneAsPlanned, endsByTimerAt, setBegun, timedSetOf } from './timed-set';
import { openingSet } from './turns';

// How «По таймеру» goes on by itself (requirements 5.4): what follows the end of a set and of a rest. The
// commands write one step of it, and the signals are told of all the steps to come (timer-signals.ts).

/** What the end of a round asks of an exercise in it. */
export type RoundCard = Pick<WorkoutExercise, 'id' | 'restSec'> & {
  readonly sets: readonly Pick<WorkoutSet, 'isDone' | 'isWarmUp'>[];
};

/** A card with its sets in their order. */
export type TimedCard = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** The exercises it is done in turns with, itself too; how far it is itself is not asked of it here. */
  readonly block: Block<RoundCard>;
};

/** Each set of a superset waits for «Старт» (requirements 5.6): the place is changed between its exercises. */
const waitsForStart = (block: Block<unknown>): boolean => isSuperset(block);

/**
 * Whether what is timed in the block may go on by itself: through rests only, so not while «Таймер отдыха» is
 * off.
 */
export const mayGoOn = (block: Block<unknown>, isRestOn: boolean): boolean =>
  isRestOn && !waitsForStart(block);

/**
 * The set that begins by itself at the end of a rest of the card; null: the rest is an ordinary one, and the
 * set waits for «Старт». Asked now and not when the rest
 * began: the mode is switched, sets come and go, and so do supersets.
 */
export const setLedTo = (
  { goesOn }: Pick<RestTimer, 'goesOn'>,
  { card, sets, block }: TimedCard,
): WorkoutSet | null => {
  if (!goesOn || waitsForStart(block) || card.timerMode !== SET_TIMER_MODE.Planned) return null;
  const nextId = openingSet([{ ...card, sets }], card.id);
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

/** A timer that runs, of a rest or of a set, with what decides how it goes on. */
export type RunningTimer = TimedCard & { readonly timer: CurrentTimer; readonly rules: RestRules };

/** Whether another exercise than the card has a set to do; `sets`: those of the whole workout. */
export const hasOtherToDo = (sets: readonly WorkoutSet[], cardId: string): boolean =>
  hasSetToDo(sets.filter(({ workoutExerciseId }) => workoutExerciseId !== cardId));

type SetOver = { readonly setId: string; readonly doneAt: string; readonly goesOn: boolean };

/**
 * The timer after a set that was done, which the sets say already: a rest, while «Таймер отдыха» is on and a
 * set of the workout is to be done. In a superset it is the one of its first exercise, after a round, and after a warm-up
 * its own. With a planned rest of none «По таймеру» begins the next set at once.
 */
export const timerAfterSet = (
  { setId, doneAt, goesOn }: SetOver,
  of: TimedCard,
  rules: RestRules,
): CurrentTimer | null => {
  const { card, sets } = of;
  const block = of.block.map((one) => (one.id === card.id ? { ...one, sets } : one));
  const isWarmUp = sets.find(({ id }) => id === setId)?.isWarmUp ?? false;
  const isRestDue = isWarmUp ? isRestAfterWarmUp : isRoundOver;
  if (!rules.isRestOn || !isRestDue(block, card.id)) return null;
  const { restSec } = (isRestOfRound(block, { isWarmUp }) ? block[0] : undefined) ?? card;
  const rest = restAfter(setId, doneAt, restSec);
  if (rest === null) {
    const next = setLedTo({ goesOn }, of);
    return next && setInChain(next.id, doneAt);
  }
  if (hasSetToDo(sets)) return { ...rest, goesOn: goesOn && mayGoOn(block, rules.isRestOn) };
  return rules.hasOtherToDo() ? rest : null;
};

/** When something happens by itself; null: only a gesture ends the timer. */
export const nextZeroAt = (timer: CurrentTimer | null, of: TimedCard): string | null => {
  // At the end of an ordinary rest too the chain is over: nothing brings it back but «Старт».
  if (isRestTimer(timer)) return timer.goesOn ? timer.restEndsAt : null;
  const timed = timedSetOf(timer, of);
  return timed && endsByTimerAt(timed.run);
};

/** What a chain has come to: the sets as they are then, and the timer that runs then. */
export type ChainStep = {
  readonly timer: CurrentTimer | null;
  readonly sets: readonly WorkoutSet[];
};

/** What follows by itself at the 0 of the timer, and when that is; null: nothing does. */
export const stepOfChain = (
  timer: CurrentTimer,
  of: TimedCard,
  rules: RestRules,
): (ChainStep & { readonly at: string }) | null => {
  if (isRestTimer(timer)) {
    const next = setLedTo(timer, of);
    const at = timer.restEndsAt;
    return next && { timer: setInChain(next.id, at), sets: of.sets, at };
  }
  const timed = timedSetOf(timer, of);
  const doneAt = timed && endsByTimerAt(timed.run);
  if (timed === null || doneAt === null) return null;
  const { set, run } = timed;
  const done = { ...NO_REST_BEFORE, ...doneAsPlanned(run) };
  const sets = withChangedSets(of.sets, setsOnDone(of.card, of.sets, set, done));
  const over = { setId: set.id, doneAt, goesOn: timer.goesOn };
  return { timer: timerAfterSet(over, { ...of, sets }, rules), sets, at: doneAt };
};
