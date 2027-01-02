import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';
import {
  createMemoryModel,
  makeFinishedWorkout,
  makeHistory,
  makeWorkout,
  type MemorySeed,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import {
  monthOf,
  MS_PER_MINUTE,
  type Period,
  PERIOD,
  type WorkoutSummary,
  workoutsOfDay,
} from '@setvik/shared/workout';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { storeShippedCatalog } from '../db/catalog-store';
import { SHIPPED_CATALOG } from '../db/shipped-catalog';
import { createSqliteReadModel } from '../db/sqlite-read-model';
import { countingDb } from '../db/testing/counting-db';
import { seedChanges } from '../db/testing/seed';
import { writeRowChanges } from '../db/write-row-changes';
import { reportError } from '../errors/error-sink';
import { registerHistory } from './history-reader';
import { historyVersionStore } from './history-version';
import {
  HISTORY_PAGE,
  type HistoryAnswer,
  readDurations,
  readHistoryMonth,
  readHistoryPage,
  readHistorySpan,
  readPastWorkout,
} from './past-workouts';
import { openSettingsDb } from './testing/harness';
import { runningApp } from './testing/running-app';

vi.mock('../errors/error-sink', () => ({ reportError: vi.fn() }));

const { Workouts } = TABLE_NAME;
const { Bench, Row, Dips } = REFERENCE_EXERCISE;

const valueOf = <T>(answer: HistoryAnswer<T>): T => {
  if (!answer.ok) throw new Error('not read');
  return answer.value;
};
const idsOf = (workouts: readonly WorkoutSummary[]) => workouts.map(({ id }) => id);

/** The rows in a database of the phone, which the readers read. */
const open = (...seeds: readonly MemorySeed[]) => {
  const db = countingDb(openSettingsDb());
  storeShippedCatalog(db, SHIPPED_CATALOG);
  for (const seed of seeds) writeRowChanges(db, seedChanges(seed));
  registerHistory(createSqliteReadModel(db));
  db.reset();
  return db;
};

beforeEach(() => {
  vi.mocked(reportError).mockReset();
});
afterEach(() => {
  registerHistory(null);
});

describe('a past workout', () => {
  it('is there as it was recorded: the warm-ups first, both sides, what was not done, its own type and units', () => {
    open(REFERENCE_HISTORY);
    const whole = (at: number) => valueOf(readPastWorkout(pastWorkoutId(at)));
    const upper = whole(4);
    expect(upper?.workout).toMatchObject({ localDay: '2025-12-22', name: 'Верх' });
    expect(upper?.cards.map(({ card }) => card.exerciseSlug)).toEqual([Bench.key, Row.key]);
    expect(upper?.cards.map(({ sets }) => sets)).toMatchObject([
      [
        { weight: 110, reps: 3, isWarmUp: true },
        { weight: 95, reps: 3, isWarmUp: false },
        { weight: 120, reps: 5, isWarmUp: false, doneAt: null },
      ],
      [
        { weight: 32.5, reps: null, repsLeft: 7, repsRight: 7 },
        { weight: 25, reps: null, repsLeft: 14, repsRight: 11 },
      ],
    ]);
    expect(whole(6)?.cards[0]).toMatchObject({
      card: { exerciseSlug: Bench.key, weightUnit: 'lb' },
      sets: [{ weight: 225 }, { weight: 245 }],
    });
    // «Свой вес» now, and «Вес × повторы» then.
    expect(whole(1)?.cards.at(-1)).toMatchObject({
      card: { exerciseId: Dips.key, type: 'weight_reps' },
      sets: [{ weight: 60, reps: 20 }],
    });
  });

  it('is none of one that runs, nor of one that is gone', () => {
    open({ [Workouts]: [makeWorkout()] });
    expect(readPastWorkout(TEST_ID.Workout)).toEqual({ ok: true, value: null });
    expect(readPastWorkout(testUuid(299))).toEqual({ ok: true, value: null });
  });
});

describe('the workouts of the history', () => {
  const at = (time: string) => `2026-01-05T${time}:00.000Z`;
  const [EARLY, LATE] = [testUuid(1), testUuid(2)];
  const [NEXT_DAY, TWIN] = [testUuid(3), testUuid(4)];
  const over = (id: string, startedAt: string, finishedAt: string | null, localDay?: string) =>
    makeFinishedWorkout({ id, startedAt, finishedAt, ...(localDay && { localDay }) });
  /** Two on one day, two of the day after that began at the same time, and one that runs. */
  const SEVERAL: MemorySeed = {
    [Workouts]: [
      over(LATE, at('18:20'), at('19:00')),
      over(EARLY, at('08:00'), null),
      over(TWIN, at('22:00'), at('22:30'), '2026-01-06'),
      over(NEXT_DAY, at('22:00'), at('22:30'), '2026-01-06'),
      makeWorkout({ startedAt: at('23:00'), localDay: '2026-01-06' }),
    ],
  };

  it.each([
    ['the database', () => createSqliteReadModel(open(SEVERAL))],
    ['the rows', () => createMemoryModel(SEVERAL)],
  ])('are in one order, by %s: the day, then the start, then the id', (_from, model) => {
    registerHistory(model());
    const all = [TWIN, NEXT_DAY, LATE, EARLY];
    expect(idsOf(valueOf(readHistoryPage(null)))).toEqual(all);
    expect(valueOf(readHistorySpan())).toEqual({ count: 4, firstDay: '2026-01-05' });
    const one: WorkoutSummary[] = [];
    while (one.length < all.length) {
      const next = valueOf(readHistoryPage(one.at(-1) ?? null, 1));
      expect(next).toHaveLength(1);
      one.push(...next);
    }
    expect(idsOf(one)).toEqual(all);
    expect(valueOf(readHistoryPage(one.at(-1) ?? null))).toEqual([]);
    const month = valueOf(readHistoryMonth(monthOf('2026-01-05')));
    expect(idsOf(month)).toEqual(all);
    // The sheet of a day goes by the start.
    expect(workoutsOfDay(month, '2026-01-05')).toMatchObject([
      { id: EARLY, minutes: null, sets: 0, exercises: [] },
      { id: LATE, minutes: 40 },
    ]);
  });

  it('the page after a workout that was deleted since leaves no other one out', () => {
    const h = runningApp(countingDb(openSettingsDb()));
    const past = Array.from({ length: 5 }, (_, n) => ({
      workout: { localDay: `2025-06-0${String(n + 1)}` },
      cards: [{ key: SQUAT.slug, sets: [{ weight: 50, reps: 10 }] }],
    }));
    writeRowChanges(h.db, seedChanges(makeHistory(past)));
    registerHistory(createSqliteReadModel(h.db));
    const first = valueOf(readHistoryPage(null, 2));
    h.run(COMMAND_KIND.DeleteWorkout, { id: pastWorkoutId(4) });
    h.run(COMMAND_KIND.DeleteWorkout, { id: pastWorkoutId(3) });
    const second = valueOf(readHistoryPage(first.at(-1) ?? null, 2));
    expect(idsOf(second)).toEqual([pastWorkoutId(2), pastWorkoutId(1)]);
  });

  it('are read by as many statements, however many there are', () => {
    const set = { weight: 50, reps: 10 };
    const read = (workouts: number, cards: number) => {
      const past = Array.from({ length: workouts }, () => ({
        cards: Array.from({ length: cards }, () => ({ key: Bench.key, sets: [set, set, set] })),
      }));
      const db = open(makeHistory(past));
      const asked = (act: () => HistoryAnswer<unknown>) => {
        db.reset();
        expect(act().ok).toBe(true);
        return db.statements();
      };
      return {
        span: asked(readHistorySpan),
        month: asked(() => readHistoryMonth('2026-01')),
        page: asked(() => readHistoryPage(null)),
        durations: asked(() => readDurations({ kind: PERIOD.Year }, TEST_DAY)),
        whole: asked(() => readPastWorkout(pastWorkoutId(0))),
      };
    };
    const few = read(1, 1);
    expect(few).toEqual({ span: 1, month: 2, page: 2, durations: 2, whole: 3 });
    expect(read(200, 8)).toEqual(few);
    expect(valueOf(readHistoryPage(null))).toHaveLength(HISTORY_PAGE);
  });
});

describe('how long the workouts of a period took', () => {
  const TODAY = '2026-12-08';
  const lasted = (localDay: string, minutes: number | null, pausedSec = 0) => ({
    workout: {
      localDay,
      startedAt: `${localDay}T10:00:00.000Z`,
      finishedAt:
        minutes === null
          ? null
          : new Date(
              Date.parse(`${localDay}T10:00:00.000Z`) + minutes * MS_PER_MINUTE,
            ).toISOString(),
      pausedSec,
    },
    cards: [],
  });
  const PAST: MemorySeed = makeHistory([
    lasted(TODAY, 50),
    // An hour and ten minutes, and a pause of ten.
    lasted('2026-12-01', 70, 600),
    lasted('2026-11-20', null),
    // The first of the last 30 days, and the day before it.
    lasted('2026-11-09', 40),
    lasted('2026-11-08', 44),
    // The first of the last 365, and the day before it.
    lasted('2025-12-09', 30),
    lasted('2025-12-08', 20),
    lasted('2025-01-01', 90),
    lasted('2024-12-31', 100),
  ]);
  const PERIODS: readonly [string, Period, [number, number], [number, number] | null][] = [
    // (50 + 60 + 40) / 3, and 44 alone.
    ['a month', { kind: PERIOD.Month }, [3, 50], [1, 44]],
    // (50 + 60 + 40 + 44 + 30) / 5 = 224 / 5, and (20 + 90 + 100) / 3.
    ['a year', { kind: PERIOD.Year }, [5, 44.8], [3, 70]],
    // (50 + 60 + 40 + 44) / 4 = 194 / 4, and (30 + 20 + 90) / 3 = 140 / 3.
    ['2026', { kind: PERIOD.CalendarYear, year: null }, [4, 48.5], [3, 140 / 3]],
    ['2025', { kind: PERIOD.CalendarYear, year: 2025 }, [3, 140 / 3], [1, 100]],
    // (224 + 210) / 8 = 434 / 8.
    ['all time', { kind: PERIOD.AllTime }, [8, 54.25], null],
  ];

  it.each([
    ['the database', () => createSqliteReadModel(open(PAST))],
    ['the rows', () => createMemoryModel(PAST)],
  ])('is their average and how many there are, by %s', (_from, model) => {
    registerHistory(model());
    for (const [name, period, now, before] of PERIODS) {
      const read = valueOf(readDurations(period, TODAY));
      const [count, average] = now;
      expect(read.now.workouts, name).toHaveLength(count);
      expect(read.now.average, name).toBeCloseTo(average, 9);
      expect(read.before?.workouts.length, name).toBe(before?.[0]);
      if (before !== null) expect(read.before?.average, name).toBeCloseTo(before[1], 9);
    }
    const quiet = valueOf(readDurations({ kind: PERIOD.CalendarYear, year: 2023 }, TODAY));
    expect(quiet.now).toEqual({ workouts: [], average: null });
  });

  it('is of finished workouts alone', () => {
    open({ [Workouts]: [makeWorkout()] });
    expect(valueOf(readDurations({ kind: PERIOD.AllTime }, TEST_DAY)).now.workouts).toEqual([]);
  });
});

describe('a screen of the history', () => {
  it('hears of a finish, a delete and the «Отменить» of each, and of no other gesture', () => {
    const h = runningApp();
    const heard = (act: () => unknown) => {
      const { version } = historyVersionStore.getState();
      act();
      return historyVersionStore.getState().version !== version;
    };
    const undo = (inverse: ReturnType<typeof h.run>['inverse']) => () => {
      if (inverse === null) throw new Error('no «Отменить»');
      expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
    };
    const id = TEST_ID.Workout;
    const set = { id: testUuid(1_001), doneAt: TEST_NOW };
    let inverse: ReturnType<typeof h.run>['inverse'] = null;
    const finish = () => {
      const payload = { id, finishedAt: testIsoAt(9), isLeft: false, lineup: null };
      ({ inverse } = h.run(COMMAND_KIND.FinishWorkout, payload));
    };
    expect(
      heard(() => {
        h.add(1_000, SQUAT.slug, 1);
      }),
    ).toBe(false);
    expect(heard(() => h.run(COMMAND_KIND.CompleteWorkoutSet, set))).toBe(false);
    expect(heard(finish)).toBe(true);
    expect(heard(undo(inverse))).toBe(true);
    finish();
    expect(
      heard(() => {
        ({ inverse } = h.run(COMMAND_KIND.DeleteWorkout, { id }));
      }),
    ).toBe(true);
    expect(heard(undo(inverse))).toBe(true);
  });

  it('is told that the history cannot be read, and so is the log', () => {
    const db = open(REFERENCE_HISTORY);
    registerHistory(
      createSqliteReadModel({
        ...db,
        all: () => {
          throw new Error('disk');
        },
      }),
    );
    const reads = [
      readHistorySpan,
      () => readHistoryMonth('2026-01'),
      () => readHistoryPage(null),
      () => readDurations({ kind: PERIOD.AllTime }, TEST_DAY),
      () => readPastWorkout(pastWorkoutId(0)),
    ];
    for (const read of reads) expect(read()).toEqual({ ok: false });
    expect(reportError).toHaveBeenCalledTimes(reads.length);
    expect(reportError).toHaveBeenCalledWith('history_read', expect.any(String), expect.any(Error));
  });
});
