import { type Command, COMMAND_KIND } from '@tally/shared/commands';
import { TABLE_NAME } from '@tally/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeCurrentRest,
  makeSettings,
  makeWorkout,
  SQUAT,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
} from '@tally/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openSettingsDb } from '@/lib/store/testing/harness';
import { failingDb } from '@/lib/db/testing/failing-db';
import type { FollowedRest, TimerSignal } from '@/lib/timer-signal/timer-signal';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';
import { seedCard, setId } from '@/testing/workout-cards';

import { RestSignal } from './rest-signal';

// What the phone's own code is told of the rest (requirements 5.3, 5.4), over the real dispatcher and
// SQLite: each gesture as it is written, a start of the app, and a change of the signal or the language.

const phone = vi.hoisted(() => ({
  follow: vi.fn(),
  stop: vi.fn(),
  playExample: vi.fn(),
  askForNotificationsOnce: vi.fn(() => Promise.resolve(false)),
  addListener: vi.fn<TimerSignal['addListener']>(() => ({ remove: () => undefined })),
}));
const sink = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone }));
vi.mock('@/lib/errors/error-sink', () => sink);
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-linking', () => ({ createURL: (path: string) => `tally-test:/${path}` }));

const db = { current: failingDb(openSettingsDb()) };
let app: AppHarness;
let m: Mounted;

const launch = () => {
  m = mount(<RestSignal />);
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
  ...phone.follow.mock.calls.map(([rest]) => rest as FollowedRest),
  ...phone.stop.mock.calls.map(() => 'stop'),
];
const at = (seconds: number) => {
  vi.setSystemTime(Date.parse(testIsoAt(seconds)));
};
const ends = (seconds: number, isSignalled = true) =>
  expect.objectContaining({ endsAt: Date.parse(testIsoAt(seconds)), isSignalled }) as unknown;

const [FIRST, SECOND] = [setId(0, 0), setId(0, 1)];
const complete = (id: string, seconds: number): Command => ({
  kind: COMMAND_KIND.CompleteWorkoutSet,
  payload: { id, doneAt: testIsoAt(seconds) },
});
const move = (bySec: -15 | 15): Command => ({
  kind: COMMAND_KIND.MoveRestEnd,
  payload: { setId: FIRST, bySec },
});
const settings = (payload: Partial<ReturnType<typeof makeSettings>>): Command => ({
  kind: COMMAND_KIND.UpdateSettings,
  payload,
});

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW), toFake: ['Date'] });
  vi.clearAllMocks();
  db.current = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT), db.current);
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
        endsAt: Date.parse(testIsoAt(90)),
        isSignalled: true,
        withSound: false,
        runningText: 'Отдых · Присед',
        overText: 'Отдых окончен',
        channelName: 'Отдых',
        url: 'tally-test://workout',
      },
    ]);
  });

  it('by every gesture that moves it, ends it or takes it along, and by no other', () => {
    launch();
    toldBy(complete(FIRST, 0));
    expect(toldBy(move(15))).toEqual([ends(105)]);
    const edit = { kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SECOND, reps: 9 } } as const;
    expect(toldBy(edit)).toEqual([]);
    const begin = { setId: FIRST, endedAt: testIsoAt(20) };
    expect(toldBy({ kind: COMMAND_KIND.EndRest, payload: begin })).toEqual(['stop']);
    expect(toldBy(complete(SECOND, 40))).toEqual([ends(130)]);
    expect(toldBy(complete(setId(0, 2), 100))).toEqual([ends(190)]);
    expect(toldBy(settings({ restTimerEnabled: false }))).toEqual(['stop']);
    toldBy(settings({ restTimerEnabled: true }));
    expect(toldBy(complete(setId(1, 0), 200))).toEqual([ends(290)]);
    const finish = { id: TEST_ID.Workout, finishedAt: testIsoAt(210) };
    expect(toldBy({ kind: COMMAND_KIND.FinishWorkout, payload: finish })).toEqual(['stop']);
  });

  it('again in the other language and with the other signal', () => {
    launch();
    toldBy(complete(FIRST, 0));
    expect(toldBy(settings({ locale: 'en' }))).toMatchObject([
      { runningText: 'Rest · Squat', overText: 'Rest is over', channelName: 'Rest' },
    ]);
    expect(toldBy(settings({ timerSignal: 'sound' }))).toMatchObject([{ withSound: true }]);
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
      [TABLE_NAME.CurrentRest]: [makeCurrentRest({ setId: FIRST, endsAt: testIsoAt(9) })],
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

describe('late is silent', () => {
  it('at a start of the app after the end', () => {
    app.seed({
      [TABLE_NAME.CurrentRest]: [makeCurrentRest({ setId: FIRST, endsAt: testIsoAt(9) })],
    });
    at(10);
    launch();
    expect(told()).toEqual([ends(9, false)]);
  });

  it('at an «Отменить» that brings back a rest already over, and not at one before its end', () => {
    launch();
    for (const [back, isSignalled] of [
      [80, true],
      [91, false],
    ] as const) {
      at(0);
      if (app.rows(TABLE_NAME.CurrentRest).length === 0) toldBy(complete(FIRST, 0));
      const undo = undoOf({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: FIRST } });
      at(back);
      expect(toldBy(undo)).toEqual([ends(90, isSignalled)]);
    }
  });

  it('but «−15 с» that ends a rest signals, once', () => {
    launch();
    toldBy(complete(FIRST, 0));
    at(80);
    expect(toldBy(move(-15))).toEqual([ends(75)]);
    expect(toldBy(move(-15))).toEqual([ends(60, false)]);
    at(81);
    toldBy(move(15));
    toldBy(move(15));
    expect(toldBy(move(15))).toEqual([ends(105)]);
  });
});

describe('a failure of the phone’s own code', () => {
  it('leaves the gesture written and is reported once', () => {
    launch();
    phone.follow.mockImplementationOnce(() => {
      throw new Error('no service');
    });
    toldBy(complete(FIRST, 0));
    expect(app.rows(TABLE_NAME.CurrentRest)).toMatchObject([{ setId: FIRST }]);
    expect(sink.reportError.mock.calls).toEqual([
      ['signal', 'the phone was not told of the rest', new Error('no service')],
    ]);
    expect(app.reported).toEqual([]);
  });

  it('that comes later is reported too', () => {
    launch();
    phone.addListener.mock.calls[0]?.[1]({ detail: 'no player' });
    expect(sink.reportError.mock.calls).toEqual([
      ['signal', 'the phone did not signal', 'no player'],
    ]);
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
});
