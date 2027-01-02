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
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { monthOf, type WorkoutSummary, workoutsOfDay } from '@setvik/shared/workout';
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
    expect(upper?.workout).toMatchObject({ localDay: '2025-12-22', programWorkoutName: 'Верх' });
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
        whole: asked(() => readPastWorkout(pastWorkoutId(0))),
      };
    };
    const few = read(1, 1);
    expect(few).toEqual({ span: 1, month: 2, page: 2, whole: 3 });
    expect(read(200, 8)).toEqual(few);
    expect(valueOf(readHistoryPage(null))).toHaveLength(HISTORY_PAGE);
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
      () => readPastWorkout(pastWorkoutId(0)),
    ];
    for (const read of reads) expect(read()).toEqual({ ok: false });
    expect(reportError).toHaveBeenCalledTimes(reads.length);
    expect(reportError).toHaveBeenCalledWith('history_read', expect.any(String), expect.any(Error));
  });
});
