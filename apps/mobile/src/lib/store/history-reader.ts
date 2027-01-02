import type { ReadModel } from '@setvik/shared/commands';
import { type Recording, plannedFieldsOf } from '@setvik/shared/exercise';
import { exerciseKeyOf } from '@setvik/shared/model';
import {
  type DatedSet,
  lastDaysOf,
  NO_PAST_TIMES,
  type PastSet,
  type PastTime,
  type PastTimes,
  pastTimesInProgram,
  pastTimesOf,
  type ProgramPlace,
  strongestDated,
} from '@setvik/shared/workout';

import { reportUnlessRefused } from '../db/report-unless-refused';
import { ERROR_KIND } from '../errors/constants';
import { noteHistoryChanged } from './history-version';

// What the app asks of the history. The store holds none of it (state-model.md): the answer is read from the
// database, registered with the dispatcher once the runtime has one. What a workout asks, running or of a program, is
// kept here until the history changes, so an exercise, a workout of a program and the days of a program are each read
// once; a workout that begins changes none of it, and its first screen has what its start has read. The screens of the
// history itself keep nothing here (past-workouts.ts).

export type HistoryReader = Pick<
  ReadModel,
  | 'countFinishedWorkouts'
  | 'getPastSets'
  | 'getDifferentSets'
  | 'getPastSetsOfProgramWorkout'
  | 'getDaysOfProgramWorkouts'
  | 'getHistorySpan'
  | 'getWorkoutsOfDays'
  | 'getTimedWorkouts'
  | 'getWorkoutsAfter'
  | 'getWorkout'
  | 'getWorkoutExercises'
  | 'getWorkoutSets'
>;

/** An exercise of a workout of a program, whose times are those of that workout (requirements 3.2). */
export type TimesInProgram = ProgramPlace & { readonly programWorkoutId: string };

let registered: HistoryReader | null = null;

/** The best and the last time of each exercise that was asked of; null: it could not be read. */
const pastTimes = new Map<string, PastTimes | null>();
/** Every set of the past workouts of a workout of a program: one read for all its exercises. */
const pastOfProgram = new Map<string, readonly PastSet[]>();
/** The strongest set in the history of each exercise that was asked of, if there is one; null: it could not be read. */
const strongest = new Map<string, readonly DatedSet[] | null>();
/** The last days of the workouts of a program; null: they could not be read. */
const lastDays = new Map<string, ReadonlyMap<string, string> | null>();

/**
 * Called when a workout ends, comes back into the running one, goes or is corrected (touchesHistory), when a gesture is
 * rolled back, and when rows come from no command: what was read may be old, here and on an open screen of the history.
 * There is no more of it here than exercises asked of since.
 */
export const forgetHistory = (): void => {
  pastTimes.clear();
  pastOfProgram.clear();
  strongest.clear();
  lastDays.clear();
  noteHistoryChanged();
};

export const registerHistory = (reader: HistoryReader | null): void => {
  registered = reader;
  forgetHistory();
};

/** The reader the runtime gave; without one it throws. */
export const historyNow = (): HistoryReader => {
  if (registered === null) throw new Error('no database yet');
  return registered;
};

/** Reports that `what` could not be read. */
export const toldOfHistory = (what: string, error: unknown): void => {
  reportUnlessRefused(ERROR_KIND.HistoryRead, what, error);
};

const told = (error: unknown): null => {
  toldOfHistory('the history of an exercise', error);
  return null;
};

/**
 * In how many finished workouts an exercise stands, in one statement. An answer that could not be read is
 * reported and is null: then an own exercise counts as one of the history, for the archive loses nothing.
 */
export const readWorkoutCount = (key: string): number | null => {
  try {
    return historyNow().countFinishedWorkouts(key);
  } catch (error) {
    return told(error);
  }
};

/**
 * Which times count depends on what the exercise records, so another type is another answer; so is a workout of a
 * program against any workout, and each place there.
 */
const slotOf = (key: string, exercise: Recording, place?: TimesInProgram): string =>
  JSON.stringify([key, exercise.type, plannedFieldsOf(exercise), place]);

const readOfProgram = (programWorkoutId: string): readonly PastSet[] => {
  const known = pastOfProgram.get(programWorkoutId);
  if (known !== undefined) return known;
  const rows = historyNow().getPastSetsOfProgramWorkout(programWorkoutId);
  pastOfProgram.set(programWorkoutId, rows);
  return rows;
};

/** What is asked of: the key of an exercise, and what it records now. */
type Asked = { readonly key: string; readonly exercise: Recording };

/** Gives the times, of any workout, of each of the exercises: one statement for all that are not known yet. */
const timesAmong = (asked: readonly Asked[]): ((one: Asked) => PastTimes) => {
  const unknown = asked.filter(({ key, exercise }) => !pastTimes.get(slotOf(key, exercise)));
  const keys = [...new Set(unknown.map(({ key }) => key))];
  const rows = keys.length === 0 ? [] : historyNow().getPastSets(keys);
  return ({ key, exercise }) => {
    const slot = slotOf(key, exercise);
    const known = pastTimes.get(slot);
    if (known) return known;
    const own = rows.filter(({ card }) => exerciseKeyOf(card) === key);
    const times = pastTimesOf(exercise, own);
    pastTimes.set(slot, times);
    return times;
  };
};

/** The same as readPastTimes, of any workout, for exercises that enter a workout together. */
export const readPastTimesOf = (asked: readonly Asked[]): readonly PastTimes[] =>
  asked.map(timesAmong(asked));

/**
 * The best and the last time of an exercise under what it records now, both in one statement and once in a
 * workout: of any workout, or of the workout of a program that `place` is in, one statement for all the exercises
 * there. It throws when the history cannot be read: nothing is written then, rather than a card that starts from other
 * numbers and does not say so.
 */
export const readPastTimes = (
  key: string,
  exercise: Recording,
  place?: TimesInProgram,
): PastTimes => {
  const one = { key, exercise };
  if (place === undefined) return timesAmong([one])(one);
  const slot = slotOf(key, exercise, place);
  const known = pastTimes.get(slot);
  if (known) return known;
  const times = pastTimesInProgram(key, exercise, place, readOfProgram(place.programWorkoutId));
  pastTimes.set(slot, times);
  return times;
};

/** An exercise that is only being created was never done: nothing is read for it. */
export const knowNoPastTimes = (key: string, exercise: Recording): void => {
  const slot = slotOf(key, exercise);
  pastTimes.set(slot, NO_PAST_TIMES);
  strongest.set(slot, []);
};

/** What `cache` has in the slot, or what is read into it: a read that failed is told of once, and its answer is null. */
const shownOnce = <T>(cache: Map<string, T | null>, slot: string, read: () => T): T | null => {
  const known = cache.get(slot);
  if (known !== undefined) return known;
  try {
    const value = read();
    cache.set(slot, value);
    return value;
  } catch (error) {
    cache.set(slot, null);
    return told(error);
  }
};

/**
 * The same times, for a card that shows them (useShownHistory): read when the exercise entered, and again only when the
 * history changed or the app started. When they cannot be read, that is reported once and the answer is null.
 */
export const readShownTimes = (
  key: string,
  exercise: Recording,
  place?: TimesInProgram,
): PastTimes | null =>
  shownOnce(pastTimes, slotOf(key, exercise, place), () => readPastTimes(key, exercise, place));

/** The last of them; null also when they cannot be read. */
export const readLastTime = (
  key: string,
  exercise: Recording,
  place?: TimesInProgram,
): PastTime | null => readShownTimes(key, exercise, place)?.last ?? null;

/**
 * The strongest set of the exercise in the history, of any workout, with its day: what the sets of today are compared with. One
 * statement until the history changes. Empty: it was never done; null: the history cannot be read, which is reported once.
 */
export const readStrongest = (key: string, exercise: Recording): readonly DatedSet[] | null =>
  shownOnce(strongest, slotOf(key, exercise), () => {
    const set = strongestDated(exercise, historyNow().getDifferentSets(key, exercise.type));
    return set === null ? [] : [set];
  });

/**
 * The day each of these workouts of a program was last done, in one statement; the same answer when they cannot be read,
 * so a screen that shows a day leaves it out.
 */
export const readLastDays = (
  programWorkoutIds: readonly string[],
): ReadonlyMap<string, string> | null =>
  shownOnce(lastDays, programWorkoutIds.join(' '), () =>
    lastDaysOf(historyNow().getDaysOfProgramWorkouts(programWorkoutIds)),
  );
