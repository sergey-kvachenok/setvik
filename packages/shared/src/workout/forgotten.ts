import { z } from 'zod';

import { timestampSchema, uuidSchema } from '../model/row-fields';
import type { RunningWorkout, WorkoutSet } from '../model/workout';
import {
  ACTIVITY,
  activityOf,
  afterChain,
  recordedIfLeft,
  untilStoppedOf,
  type WhatRuns,
} from './activity';
import { hasDoneSet, lastDoneAt, withChangedSets } from './card-sets';
import type { RunningTimer } from './timer-chain';

// The question of a forgotten workout (requirements 5.8), told ahead: the app may be closed when it comes. When it
// comes and where the time stands say activityOf and afterChain; here is what it says, and whose answer a button is.

/** What the question says of the sets. */
export const SETS_SAID = {
  /** One runs until «Стоп», since then. */
  Runs: 'runs',
  /** The last one was done then. */
  Done: 'done',
  None: 'none',
} as const;
export type SetsSaid =
  | { readonly kind: typeof SETS_SAID.Runs | typeof SETS_SAID.Done; readonly at: string }
  | { readonly kind: typeof SETS_SAID.None };

/** How the question offers to end the workout, beside «Продолжить». */
export const FORGOTTEN_END = { Finish: 'finish', Cancel: 'cancel' } as const;
export type ForgottenEnd = (typeof FORGOTTEN_END)[keyof typeof FORGOTTEN_END];

/**
 * Whether there is something to finish in a workout the user had left: a done set, or one that nobody stopped and that
 * is recorded then (requirements 5.8). Otherwise it can only be cancelled.
 */
export const canFinishLeft = (
  runs: WhatRuns,
  sets: readonly Pick<WorkoutSet, 'doneAt'>[],
): boolean => hasDoneSet(sets) || recordedIfLeft(runs) !== null;

export type Forgotten = {
  readonly asksAt: string;
  readonly pausesAt: string;
  /** Since when it is paused then. */
  readonly standsAt: string;
  /** What the question is about: something done later is an answer to it (isStillAsked). */
  readonly lastActionAt: string;
  readonly sets: SetsSaid;
  readonly end: ForgottenEnd;
};

const setsSaid = (runs: WhatRuns, sets: readonly WorkoutSet[]): SetsSaid => {
  const running = untilStoppedOf(runs);
  if (running !== null) return { kind: SETS_SAID.Runs, at: running.startsAt };
  const at = lastDoneAt(sets);
  return at === null ? { kind: SETS_SAID.None } : { kind: SETS_SAID.Done, at };
};

/**
 * What becomes of the running workout when nobody does anything from now on: all that goes on by itself is over by
 * then, and its sets are done. `sets`: those of the whole workout. Null: nothing is to be asked.
 */
export const forgottenOf = (
  { lastActionAt }: Pick<RunningWorkout, 'lastActionAt'>,
  sets: readonly WorkoutSet[],
  running: RunningTimer | null,
): Forgotten | null => {
  const over =
    running === null
      ? { lastActionAt, runs: null, sets: [] }
      : afterChain(lastActionAt, running.timer, running, running.rules);
  const { asksAt, pausesAt, standsAt } = activityOf(over, over.runs, over.lastActionAt);
  if (asksAt === null || pausesAt === null) return null;
  const setsThen = withChangedSets(sets, over.sets);
  return {
    asksAt,
    pausesAt,
    standsAt,
    lastActionAt: over.lastActionAt,
    sets: setsSaid(over.runs, setsThen),
    end: canFinishLeft(over.runs, setsThen) ? FORGOTTEN_END.Finish : FORGOTTEN_END.Cancel,
  };
};

/** Which workout a question is about, and the last action it was asked after: what its buttons bring back. */
const askedAboutSchema = z.strictObject({ workoutId: uuidSchema, lastActionAt: timestampSchema });
export type AskedAbout = z.infer<typeof askedAboutSchema>;

const BETWEEN = '_';

/**
 * As one text, which the phone's own code and a link carry without reading it, so it has no character that a link
 * writes in another way.
 */
export const writeAskedAbout = ({ workoutId, lastActionAt }: AskedAbout): string =>
  `${workoutId}${BETWEEN}${String(Date.parse(lastActionAt))}`;

/** Null: the text is none of ours. */
export const readAskedAbout = (text: string): AskedAbout | null => {
  const [workoutId, ms, ...more] = text.split(BETWEEN);
  const at = new Date(Number(ms));
  if (more.length > 0 || Number.isNaN(at.getTime())) return null;
  return askedAboutSchema.safeParse({ workoutId, lastActionAt: at.toISOString() }).data ?? null;
};

/**
 * Whether a button of the question still answers it: the same workout runs, nothing was done in it since, and it is
 * asked about or paused. The last action may be an earlier one than was told ahead: a chain that broke off
 * (decisions/workout-screen.md) came to fewer sets.
 */
export const isStillAsked = (
  about: AskedAbout,
  workout: RunningWorkout | null,
  runs: WhatRuns,
  at: string,
): boolean =>
  workout?.id === about.workoutId &&
  workout.lastActionAt <= about.lastActionAt &&
  activityOf(workout, runs, at).state !== ACTIVITY.Active;
