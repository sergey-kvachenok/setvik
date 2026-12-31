import { type Command, COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openSettingsDb } from '@/lib/store/testing/harness';
import { failingDb } from '@/lib/db/testing/failing-db';
import type { FollowedTimer, TimerSignal } from '@/lib/timer-signal/timer-signal';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';
import { seedCard, seedSuperset, seedTimedCard, setId } from '@/testing/workout-cards';

import { TimerSignals } from './timer-signals';

// What the phone's own code is told of the rest (requirements 5.3, 5.4), over the real dispatcher and
// SQLite: each gesture as it is written, a start of the app, and a change of the signal or the language.

const phone = vi.hoisted(() => ({
  follow: vi.fn(),
  stop: vi.fn(),
  hasSounded: vi.fn(() => true),
  playExample: vi.fn(),
  askForNotificationsOnce: vi.fn(() => Promise.resolve(false)),
  addListener: vi.fn<TimerSignal['addListener']>(() => ({ remove: () => undefined })),
}));
const sink = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone }));
vi.mock('@/lib/errors/error-sink', () => sink);
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-linking', () => ({ createURL: (path: string) => `setvik-test:/${path}` }));

const db = { current: failingDb(openSettingsDb()) };
let app: AppHarness;
let m: Mounted;

const launch = () => {
  m = mount(<TimerSignals />);
};
const dispatch = (command: Command) => app.dispatch(command, { undoable: false });
/** What brings back what the command takes along. */
const undoOf = (command: Command): Command => {
  const inverses: (Command | null)[] = [];
  act(() => {
    const result = dispatch(command);
    if (result.ok) inverses.push(result.inverse);
  });
  const [undo] = inverses;
  if (!undo) throw new Error('no «Отменить»');
  return undo;
};
/** A gesture that is applied; what the phone was told by it, in order. */
const toldBy = (command: Command): unknown[] => {
  phone.follow.mockClear();
  phone.stop.mockClear();
  act(() => {
    expect(dispatch(command).ok).toBe(true);
  });
  return told();
};
const told = (): unknown[] => [
  ...phone.follow.mock.calls.map(([timer]) => timer as FollowedTimer),
  ...phone.stop.mock.calls.map(() => 'stop'),
];
const at = (seconds: number) => {
  vi.setSystemTime(Date.parse(testIsoAt(seconds)));
};
const ms = (seconds: number): number => Date.parse(testIsoAt(seconds));
/** Of a timer: its signals, as «end 90». */
const plays = (...signals: readonly string[]) =>
  expect.objectContaining({
    signals: signals.map((one) => {
      const [signal, seconds] = one.split(' ');
      return { at: ms(Number(seconds)), signal };
    }),
  }) as unknown;
/** A rest that ends then, and is signalled. */
const ends = (seconds: number) => plays(`end ${String(seconds)}`);

const [FIRST, SECOND] = [setId(0, 0), setId(0, 1)];
const complete = (id: string, seconds: number): Command => ({
  kind: COMMAND_KIND.CompleteWorkoutSet,
  payload: { id, doneAt: testIsoAt(seconds) },
});
const move = (bySec: -15 | 15): Command => ({
  kind: COMMAND_KIND.MoveRestEnd,
  payload: { setId: FIRST, bySec, movedAt: new Date().toISOString() },
});
const settings = (payload: Partial<ReturnType<typeof makeSettings>>): Command => ({
  kind: COMMAND_KIND.UpdateSettings,
  payload,
});

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW), toFake: ['Date'] });
  vi.clearAllMocks();
  db.current = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), db.current);
  app.seed({ [TABLE_NAME.Workouts]: [makeWorkout()] });
  const two = [
    [80, 8],
    [80, 8],
    [80, 8],
  ] as const;
  seedCard(app, 0, SQUAT.slug, two);
  seedCard(app, 1, DEADLIFT.slug, two);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('the phone is told of the rest', () => {
  it('with the end, the texts and the signal, as «Готово» is written', () => {
    launch();
    expect(toldBy(complete(FIRST, 0))).toEqual([
      {
        signals: [{ at: ms(90), signal: 'end' }],
        lines: [
          { from: 0, text: 'Отдых · Присед', zeroAt: ms(90) },
          { from: ms(90), text: 'Отдых окончен', zeroAt: null },
        ],
        withSound: false,
        channelName: 'Таймер',
        url: 'setvik-test://workout',
      },
    ]);
  });

  it('by every gesture that moves it, ends it or takes it along, and by no other', () => {
    launch();
    toldBy(complete(FIRST, 0));
    expect(toldBy(move(15))).toEqual([ends(105)]);
    const edit = { kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SECOND, reps: 9 } } as const;
    expect(toldBy(edit)).toEqual([]);
    const begin = { setId: FIRST, endedAt: testIsoAt(20), goesOn: true };
    expect(toldBy({ kind: COMMAND_KIND.EndRest, payload: begin })).toEqual(['stop']);
    expect(toldBy(complete(SECOND, 40))).toEqual([ends(130)]);
    expect(toldBy(complete(setId(0, 2), 100))).toEqual([ends(190)]);
    expect(toldBy(settings({ restTimerEnabled: false }))).toEqual(['stop']);
    toldBy(settings({ restTimerEnabled: true }));
    expect(toldBy(complete(setId(1, 0), 200))).toEqual([ends(290)]);
    const finish = { id: TEST_ID.Workout, finishedAt: testIsoAt(210), isLeft: false, lineup: null };
    expect(toldBy({ kind: COMMAND_KIND.FinishWorkout, payload: finish })).toEqual(['stop']);
  });

  it('again in the other language and with the other signal', () => {
    launch();
    toldBy(complete(FIRST, 0));
    expect(toldBy(settings({ locale: 'en' }))).toMatchObject([
      { lines: [{ text: 'Rest · Squat' }, { text: 'Rest is over' }], channelName: 'Timer' },
    ]);
    expect(toldBy(settings({ timerSignal: 'sound' }))).toMatchObject([{ withSound: true }]);
  });

  it('of a superset after a round only, and by the name of the exercise once it stands alone', () => {
    const ids = app.rows(TABLE_NAME.WorkoutExercises).map(({ id }) => id);
    seedSuperset(app, ids);
    launch();
    expect(toldBy(complete(FIRST, 0))).toEqual([]);
    expect(toldBy(complete(setId(1, 0), 10))).toMatchObject([
      { lines: [{ text: 'Отдых после круга', zeroAt: ms(100) }, { text: 'Отдых окончен' }] },
    ]);
    const leave = { kind: COMMAND_KIND.LeaveSuperset, payload: { id: ids[0] ?? '' } } as const;
    expect(toldBy(leave)).toMatchObject([
      { lines: [{ text: 'Отдых · Становая тяга', zeroAt: ms(100) }, { text: 'Отдых окончен' }] },
    ]);
  });

  it('of a superset after a warm-up by the name of its own exercise (requirements «5.2а»)', () => {
    const ids = app.rows(TABLE_NAME.WorkoutExercises).map(({ id }) => id);
    seedSuperset(app, ids);
    launch();
    const setIds: [string, string] = [testUuid(900), testUuid(901)];
    dispatch({ kind: COMMAND_KIND.AddWarmUp, payload: { id: ids[1] ?? '', setIds } });
    expect(toldBy(complete(setIds[0], 0))).toMatchObject([
      { lines: [{ text: 'Отдых · Становая тяга', zeroAt: ms(90) }, { text: 'Отдых окончен' }] },
    ]);
  });

  it('by no gesture that rolled back', () => {
    launch();
    toldBy(complete(FIRST, 0));
    phone.follow.mockClear();
    act(() => {
      db.current.failOnce('RELEASE');
      expect(dispatch(move(15)).ok).toBe(false);
      expect(() =>
        app.gesture(() => {
          dispatch(move(15));
          throw new Error('the rest of the gesture failed');
        }),
      ).toThrow();
    });
    expect(told()).toEqual([]);
  });

  it('at a start of the app, once the rows are read and not before', () => {
    app.seed({
      [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: FIRST, restEndsAt: testIsoAt(9) })],
    });
    const read = app.store.getState();
    app.store.setState(app.store.getInitialState(), true);
    launch();
    expect(told()).toEqual([]);
    act(() => {
      app.store.setState(read, true);
    });
    expect(told()).toEqual([ends(9)]);
  });

  it('that there is none, at a start without one: a line may be left from before', () => {
    launch();
    expect(told()).toEqual(['stop']);
  });
});

describe('the phone is told of a set with a time', () => {
  const [PLANKED, NEXT] = [setId(2, 0), setId(2, 1)];
  const CHAIN = ['short 37', 'short 38', 'short 39', 'start 40', 'end 60', 'end 75'] as const;
  const start: Command = {
    kind: COMMAND_KIND.StartTimedSet,
    payload: { id: PLANKED, startedAt: testIsoAt(0) },
  };
  const end = (seconds: number): Command => ({
    kind: COMMAND_KIND.EndTimedSet,
    payload: { id: PLANKED, endedAt: testIsoAt(seconds) },
  });
  let card: string;
  beforeEach(() => {
    card = seedTimedCard(app, 2, [{ timeSec: 20 }, { timeSec: 20 }], { restSec: 15 });
    launch();
  });

  it('with all that comes by itself, to the end of the exercise', () => {
    const [timer] = toldBy(start) as [FollowedTimer];
    expect(timer).toEqual(plays('short 2', 'short 3', 'short 4', 'start 5', 'end 25', ...CHAIN));
    expect(timer.lines).toEqual([
      { from: ms(0), text: 'Приготовьтесь', zeroAt: ms(5) },
      { from: ms(5), text: 'Подход 1 из 2', zeroAt: ms(25) },
      { from: ms(25), text: 'Следующий подход через', zeroAt: ms(40) },
      { from: ms(40), text: 'Подход 2 из 2', zeroAt: ms(60) },
      { from: ms(60), text: 'Отдых · Планка', zeroAt: ms(75) },
      { from: ms(75), text: 'Отдых окончен', zeroAt: null },
    ]);
  });

  it('again as its end is written, with the signal of that end', () => {
    toldBy(start);
    at(25.004);
    expect(toldBy(end(25.004))).toEqual([plays('end 25', ...CHAIN)]);
  });

  it('after «Стоп» with the ordinary rest only', () => {
    toldBy(start);
    at(12);
    expect(toldBy(end(12))).toEqual([plays('start 5', 'end 27')]);
  });

  it('as the next set changes, or the mode, but not while a 0 waits to be written', () => {
    toldBy(start);
    at(25);
    toldBy(end(25));
    const edit: Command = {
      kind: COMMAND_KIND.EditWorkoutSet,
      payload: { id: NEXT, timeSec: 30 },
    };
    expect(toldBy(edit)).toEqual([
      plays('end 25', 'short 37', 'short 38', 'short 39', 'start 40', 'end 70', 'end 85'),
    ]);
    const switchTo = (timerMode: 'planned' | 'until_stopped'): Command => ({
      kind: COMMAND_KIND.ChangeWorkoutTimerMode,
      payload: { id: card, timerMode, changedAt: testIsoAt(26) },
    });
    expect(toldBy(switchTo('until_stopped'))).toEqual([plays('end 25', 'end 40')]);
    toldBy(switchTo('planned'));
    at(41);
    expect(toldBy(settings({ timerSignal: 'sound' }))).toEqual([]);
  });

  it('that «Стоп» while it prepares ended it: no line and no signal', () => {
    toldBy(start);
    at(3);
    expect(toldBy(end(3))).toEqual(['stop']);
  });
});

describe('late is silent', () => {
  it('at a start of the app after the end', () => {
    app.seed({
      [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: FIRST, restEndsAt: testIsoAt(9) })],
    });
    at(10);
    launch();
    expect(told()).toEqual([plays()]);
  });

  it('at an «Отменить» that brings back a rest already over, and not at one before its end', () => {
    launch();
    for (const [back, isSignalled] of [
      [80, true],
      [91, false],
    ] as const) {
      at(0);
      if (app.rows(TABLE_NAME.CurrentTimer).length === 0) toldBy(complete(FIRST, 0));
      const undo = undoOf({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: FIRST } });
      at(back);
      expect(toldBy(undo)).toEqual([isSignalled ? ends(90) : plays()]);
    }
  });

  it('but «−15 с» that ends a rest signals, once', () => {
    launch();
    toldBy(complete(FIRST, 0));
    at(80);
    expect(toldBy(move(-15))).toEqual([ends(80)]);
    // Told again, it is not repeated: it came at 80 already.
    expect(toldBy(move(-15))).toEqual([ends(80)]);
    at(81);
    toldBy(move(15));
    toldBy(move(15));
    expect(toldBy(move(15))).toEqual([plays('end 80', 'end 105')]);
  });
});

describe('a failure of the phone’s own code', () => {
  it('leaves the gesture written and is reported once', () => {
    launch();
    phone.follow.mockImplementationOnce(() => {
      throw new Error('no service');
    });
    toldBy(complete(FIRST, 0));
    expect(app.rows(TABLE_NAME.CurrentTimer)).toMatchObject([{ setId: FIRST }]);
    expect(sink.reportError.mock.calls).toEqual([
      ['signal', 'the phone was not told of the timer', new Error('no service')],
    ]);
    expect(app.reported).toEqual([]);
  });
});

describe('the notifications', () => {
  it('are asked for as a rest begins, and the line is told of again once they are allowed', async () => {
    launch();
    expect(phone.askForNotificationsOnce).not.toHaveBeenCalled();
    phone.askForNotificationsOnce.mockResolvedValueOnce(true);
    await act(async () => {
      dispatch(complete(FIRST, 0));
      await Promise.resolve();
    });
    expect(told()).toEqual([ends(90), ends(90), 'stop']);
    toldBy(move(15));
    expect(phone.askForNotificationsOnce).toHaveBeenCalledTimes(1);
  });

  it('are asked for at the first «Готово» with the rest timer off, for the question of a forgotten workout', () => {
    app.seed({ [TABLE_NAME.UserSettings]: [makeSettings({ restTimerEnabled: false })] });
    launch();
    toldBy({ kind: COMMAND_KIND.EditWorkoutSet, payload: { id: FIRST, reps: 9 } });
    expect(phone.askForNotificationsOnce).not.toHaveBeenCalled();
    toldBy(complete(FIRST, 0));
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([]);
    expect(phone.askForNotificationsOnce).toHaveBeenCalledTimes(1);
    toldBy(complete(SECOND, 60));
    expect(phone.askForNotificationsOnce).toHaveBeenCalledTimes(1);
  });
});
