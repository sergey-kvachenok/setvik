import { MS_PER_SECOND } from '../model/constants';
import { STARTED_FROM_NONE } from '../model/program';
import { MS_PER_DAY, localDayOf } from '../workout/local-day';
import { movedBy } from '../workout/stored-times';
import { blocksOf } from '../workout/superset';
import { TEST_ZONE } from './clock';
import { makeHistory, type PastWorkout } from './history';
import {
  cardSettingsOfAll,
  isOwn,
  type LongHistoryLibrary,
  makeLongHistoryLibrary,
  type Origin,
  type SettingsOf,
} from './long-history-library';
import { TRAINED } from './long-history-plan';
import { type PickBelow, setsOfDay } from './long-history-sets';
import { timesOf } from './long-history-times';
import type { MemorySeed } from './memory-store';
import { seededPick } from './seeded-pick';

// The rows of a user who trained for ten years, made by a program: what the app is measured with. It has every type of
// exercise, warm-ups, supersets, sides apart, units that changed, sets that were not done, pauses, two programs and
// workouts of none, and own exercises, one of them in the archive; no exercise whose type changed and none that was
// replaced. The numbers are only plausible: no answer of a statistic is taken from here.

const LONG_HISTORY_YEARS = 10;
const DAYS_PER_YEAR = 365.25;
const DAYS_PER_WEEK = 7;
/** Four workouts a week: how many days before its last day each is. */
const DAYS_TO_WEEK_END = [4, 3, 1, 0] as const;
/** One week in so many is missed whole: an illness, a holiday. */
const MISSED_WEEK_ONE_IN = 16;

/** One workout in so many is of no program. */
const NO_PROGRAM_ONE_IN = 8;
/** It has from five to eight exercises, of three to five sets each. */
const LEAST_EXERCISES = 5;
const EXERCISES_CHOICES = 4;
const LEAST_SETS = 3;
const SETS_CHOICES = 3;
/** One workout of a program in so many goes without one of its exercises. */
const SKIPS_ONE_IN = 4;
/** The share of the history after which the second program takes the place of the first. */
const SECOND_PROGRAM_FROM = 0.4;
/** The share after which the units and the sides are as the user has them now. */
const LATER_FROM = 0.5;

/**
 * A workout begins from 17:00 to 19:00 UTC: the same day of the calendar in Europe, in Africa and in America, so the
 * zone of the phone is not asked for.
 */
const STARTS_AT_SEC = 17 * 60 * 60;
const STARTS_WITHIN_SEC = 2 * 60 * 60;

type LongHistoryOptions = {
  /** Of seededPick, from 1 up: the same one gives the same rows. */
  readonly seed: number;
  /** YYYY-MM-DD: no workout is after it. */
  readonly endDay: string;
  /** Whole years. */
  readonly years?: number;
};

/** A day with a workout; `share`: how much of the history is over by then, from 0 to 1. */
type Day = { readonly at: string; readonly share: number };

const listOf = <T>(length: number, make: (at: number) => T): readonly T[] =>
  Array.from({ length }, (_, at) => make(at));

/** The one whose turn it is when a list goes round. */
const turnOf = <T>(list: readonly T[], turn: number): T => {
  const one = list[turn % list.length];
  if (one === undefined) throw new Error('an empty list');
  return one;
};

/** The days of each year, in their order. */
const daysOfYears = (
  { endDay, years = LONG_HISTORY_YEARS }: LongHistoryOptions,
  pick: PickBelow,
): readonly (readonly Day[])[] => {
  const weeksIn = (count: number) => Math.round((count * DAYS_PER_YEAR) / DAYS_PER_WEEK);
  const weeks = weeksIn(years);
  const dayAgo = (days: number): Day => ({
    at: movedBy(`${endDay}T00:00:00.000Z`, (-days * MS_PER_DAY) / MS_PER_SECOND),
    share: 1 - days / (weeks * DAYS_PER_WEEK),
  });
  return listOf(years, (year) =>
    listOf(weeksIn(year + 1) - weeksIn(year), (week) => weeks - 1 - weeksIn(year) - week)
      .filter(() => pick(MISSED_WEEK_ONE_IN) > 0)
      .flatMap((weeksAgo) =>
        DAYS_TO_WEEK_END.map((days) => dayAgo(weeksAgo * DAYS_PER_WEEK + days)),
      ),
  );
};

/** A workout without a program: exercises that stand one after another in the list of all. */
const ofNoProgram = (pick: PickBelow): Origin => {
  const first = pick(TRAINED.length);
  return {
    startedFrom: STARTED_FROM_NONE,
    exercises: listOf(LEAST_EXERCISES + pick(EXERCISES_CHOICES), (at) => ({
      exercise: turnOf(TRAINED, first + at),
      sets: LEAST_SETS + pick(SETS_CHOICES),
      programExerciseId: null,
      isWithPrevious: false,
    })),
  };
};

/** The exercises without one of them; what is left of a superset stays one, and one exercise is none. */
const without = (
  exercises: Origin['exercises'],
  skipped: Origin['exercises'][number] | undefined,
): Origin['exercises'] =>
  blocksOf(exercises).flatMap((block) =>
    block.filter((one) => one !== skipped).map((one, at) => ({ ...one, isWithPrevious: at > 0 })),
  );

/** The workouts of the programs in turn, some without an exercise, and now and then one of no program. */
const originsInTurn = ({ first, second }: LongHistoryLibrary, pick: PickBelow) => {
  const turns = new Map([
    [first, 0],
    [second, 0],
  ]);
  return (share: number): Origin => {
    if (pick(NO_PROGRAM_ONE_IN) === 0) return ofNoProgram(pick);
    const program = share < SECOND_PROGRAM_FROM ? first : second;
    const turn = turns.get(program) ?? 0;
    turns.set(program, turn + 1);
    const origin = turnOf(program, turn);
    const { exercises } = origin;
    const skipped = pick(SKIPS_ONE_IN) === 0 ? exercises[pick(exercises.length)] : undefined;
    return { ...origin, exercises: without(exercises, skipped) };
  };
};

/** What makes the workout of a day. */
const workoutsOf =
  (settingsOf: SettingsOf, pick: PickBelow) =>
  ({ at, share }: Day, { startedFrom, exercises }: Origin): PastWorkout => {
    const startedAt = movedBy(at, STARTS_AT_SEC + pick(STARTS_WITHIN_SEC));
    const cards = exercises.map(({ exercise, sets: count, programExerciseId, isWithPrevious }) => {
      const { before, after } = settingsOf(exercise);
      const card = share < LATER_FROM ? before : after;
      const sets = setsOfDay(card, exercise, { count, share }, pick);
      return { exercise, programExerciseId, isWithPrevious, card, restSec: card.restSec, sets };
    });
    const { sets, ...ended } = timesOf(startedAt, cards, pick);
    return {
      workout: {
        ...startedFrom,
        ...ended,
        startedAt,
        localDay: localDayOf(new Date(startedAt), TEST_ZONE),
      },
      cards: cards.map(({ exercise, programExerciseId, isWithPrevious, card }, place) => ({
        key: exercise.key,
        isOwn: isOwn(exercise),
        settings: { ...card, programExerciseId, isWithPrevious },
        sets: sets[place] ?? [],
      })),
    };
  };

/**
 * The rows in parts, to be written in this order: what the workouts name, with the programs, and then the workouts of
 * each year. A part is made when it is asked for. The settings of the app are taken as they are at first
 * (makeSettings), and the catalog as it ships has to be there.
 */
export function* makeLongHistory(options: LongHistoryOptions): Generator<MemorySeed, void> {
  const pick = seededPick(options.seed);
  const library = makeLongHistoryLibrary();
  yield library.rows;
  const nextOrigin = originsInTurn(library, pick);
  const workoutOn = workoutsOf(cardSettingsOfAll(), pick);
  let from = 0;
  for (const days of daysOfYears(options, pick)) {
    const past = days.map((day) => workoutOn(day, nextOrigin(day.share)));
    yield makeHistory(past, from);
    from += past.length;
  }
}
