import { describe, expect, it } from 'vitest';

import type { CurrentTimer } from '../model/current-timer';
import {
  makeRestTimer,
  makeSetTimer,
  makeWorkoutExercise,
  makeWorkoutSet,
  testUuid,
} from '../testing';
import { activityOf, afterChain, recordedIfLeft, type WhatRuns } from './activity';
import { runningSecondsOf } from './running-time';
import type { TimedRun } from './timed-set';
import type { TimedCard } from './timer-chain';

// The example of requirements 5.8, on the clock of the wall: the last set at 19:42.

const at = (time: string, day = '05'): string => `2026-01-${day}T${time}.000Z`;
const LAST = at('19:42:00');
const rest = (restEndsAt: string, goesOn = false) => makeRestTimer({ restEndsAt, goesOn });
const seen = (runs: WhatRuns, now: string, lastActionAt = LAST) =>
  activityOf({ lastActionAt }, runs, now);
/** A set of 20:00 whose time began at 19:42. */
const run = (timerMode: TimedRun['timerMode']): TimedRun => ({
  startsAt: LAST,
  plannedSec: 1_200,
  timerMode,
});

describe('a workout nobody touches', () => {
  it.each([
    ['with a rest to 19:45', rest(at('19:45:00')), at('20:15:00'), at('20:20:00')],
    ['after «+15 с»', rest(at('19:45:15')), at('20:15:15'), at('20:20:15')],
    ['after «−15 с»', rest(at('19:44:45')), at('20:14:45'), at('20:19:45')],
    [
      'with a rest that «−15 с» took past its end',
      rest(at('19:41:50')),
      at('20:12:00'),
      at('20:17:00'),
    ],
    ['without a rest', null, at('20:12:00'), at('20:17:00')],
  ])('%s is asked about and paused at', (_name, timer, asksAt, pausesAt) => {
    expect(seen(timer, LAST)).toEqual({ state: 'active', standsAt: LAST, asksAt, pausesAt });
    // The same answer whenever it is asked: nobody has to wait for the moments.
    expect(seen(timer, at('23:00:00'))).toEqual({
      state: 'paused',
      standsAt: LAST,
      asksAt,
      pausesAt,
    });
  });

  it('is asked about at the very moment, and paused at the very moment', () => {
    const timer = rest(at('19:45:00'));
    const states = ['20:14:59', '20:15:00', '20:19:59', '20:20:00'].map(
      (time) => seen(timer, at(time)).state,
    );
    expect(states).toEqual(['active', 'asked', 'asked', 'paused']);
  });

  it('is active while something is to end by itself', () => {
    const none = { state: 'active', standsAt: LAST, asksAt: null, pausesAt: null };
    expect(seen(run('planned'), at('23:00:00'))).toEqual(none);
    expect(seen(rest(at('19:45:00'), true), at('23:00:00'))).toEqual(none);
  });

  it('counts a set in «До остановки» to the end of its planned time, where the time stands', () => {
    const left = run('until_stopped');
    const seenAt = ['20:31:59', '20:32:00', '20:36:59', '20:37:00'].map((time) =>
      seen(left, at(time)),
    );
    expect(seenAt.map(({ state }) => state)).toEqual(['active', 'asked', 'asked', 'paused']);
    expect(seenAt[3]).toEqual({
      state: 'paused',
      standsAt: at('20:02:00'),
      asksAt: at('20:32:00'),
      pausesAt: at('20:37:00'),
    });
    // Or from what was done after that.
    expect(seen(left, at('20:42:00'), at('20:10:00'))).toEqual({
      state: 'asked',
      standsAt: at('20:10:00'),
      asksAt: at('20:40:00'),
      pausesAt: at('20:45:00'),
    });
  });

  it('records a set that is left with its plan, and only one in «До остановки»', () => {
    expect(recordedIfLeft(run('until_stopped'))).toEqual({
      timeSec: 1_200,
      doneAt: at('20:02:00'),
    });
    for (const runs of [run('planned'), makeRestTimer(), null]) {
      expect(recordedIfLeft(runs)).toBeNull();
    }
  });

  it('is paused over midnight, and never by a clock set back', () => {
    const late = { lastActionAt: at('23:50:00') };
    expect(activityOf(late, null, at('00:24:59', '06')).state).toBe('asked');
    expect(activityOf(late, null, at('00:25:00', '06'))).toMatchObject({
      state: 'paused',
      asksAt: at('00:20:00', '06'),
      pausesAt: at('00:25:00', '06'),
    });
    expect(seen(null, at('10:00:00')).state).toBe('active');
  });
});

describe('«По таймеру» left alone', () => {
  const FIRST = testUuid(300);
  /** 3 × 0:20 with a rest of 1:00. */
  const row = makeWorkoutExercise({ type: 'time', restSec: 60 });
  const sets = [0, 1, 2].map((position) =>
    makeWorkoutSet({ id: testUuid(300 + position), position, timeSec: 20 }),
  );
  const of: TimedCard = { card: row, sets, block: [{ ...row, sets }] };
  const started = makeSetTimer({ setId: FIRST, setStartsAt: LAST, goesOn: true });
  const momentsAfter = (timer: CurrentTimer | null, isRestOn: boolean, hasOther: boolean) => {
    const over = afterChain(LAST, timer, of, { isRestOn, hasOtherToDo: () => hasOther });
    return activityOf(over, over.runs, LAST);
  };

  it('counts from the last set, whose end is known ahead', () => {
    // The sets are over at 19:42:20, 19:43:40 and 19:45:00.
    expect(momentsAfter(started, true, false)).toEqual({
      state: 'active',
      standsAt: at('19:45:00'),
      asksAt: at('20:15:00'),
      pausesAt: at('20:20:00'),
    });
  });

  it('and from the rest after it, when another exercise is to be done', () => {
    expect(momentsAfter(started, true, true)).toMatchObject({
      standsAt: at('19:45:00'),
      asksAt: at('20:16:00'),
    });
  });

  it('without «Таймер отдыха» from the end of the set that runs', () => {
    expect(momentsAfter({ ...started, goesOn: false }, false, true)).toMatchObject({
      standsAt: at('19:42:20'),
      asksAt: at('20:12:20'),
    });
  });

  it('leaves an ordinary rest, and no timer, as they are', () => {
    expect(momentsAfter(null, true, true).asksAt).toBe(at('20:12:00'));
    expect(momentsAfter(rest(at('19:45:00')), true, true).asksAt).toBe(at('20:15:00'));
  });
});

describe('the time of a workout', () => {
  const START = at('19:00:00');

  it.each([
    ['without a pause', 0, at('19:42:00'), 2_520],
    ['with the pauses taken out', 3_480, at('20:50:00'), 3_120],
    ['in whole seconds', 0, '2026-01-05T19:00:01.999Z', 1],
    ['over midnight', 0, at('01:00:00', '06'), 21_600],
    ['before its start, the clock set back', 0, at('18:00:00'), 0],
    ['shorter than its pauses, the clock set back', 3_480, at('19:30:00'), 0],
  ])('%s', (_name, pausedSec, until, expected) => {
    expect(runningSecondsOf({ startedAt: START, pausedSec }, Date.parse(until))).toBe(expected);
  });
});
