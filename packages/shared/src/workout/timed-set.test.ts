import { describe, expect, it } from 'vitest';

import { testIsoAt } from '../testing';
import { endedByStop, endedBySwitch, endedByTimer, type TimedRun } from './timed-set';

// The examples of requirements 5.4. The time of each set begins at testIsoAt(0); the others are seconds after.

const run = (plannedSec: number, timerMode: TimedRun['timerMode'] = 'planned'): TimedRun => ({
  startsAt: testIsoAt(0),
  plannedSec,
  timerMode,
});
const recorded = (timeSec: number, at: number) => ({
  isRecorded: true,
  timeSec,
  doneAt: testIsoAt(at),
});
const not = (why: string) => ({ isRecorded: false, why });

describe('«По таймеру»', () => {
  it('records the planned time at 0, and nothing before', () => {
    expect(endedByTimer(run(20), testIsoAt(19.999))).toBeNull();
    expect(endedByTimer(run(20), testIsoAt(20))).toEqual({ timeSec: 20, doneAt: testIsoAt(20) });
  });

  it('is done at 0 also when that is seen an hour later, or «Стоп» comes at that moment', () => {
    const atZero = { timeSec: 20, doneAt: testIsoAt(20) };
    expect(endedByTimer(run(20), testIsoAt(3620))).toEqual(atZero);
    for (const at of [20, 20.4, 26]) {
      expect(endedByStop(run(20), testIsoAt(at))).toEqual(recorded(20, 20));
    }
  });

  it('records the real time of a set stopped before 0', () => {
    expect(endedByStop(run(20), testIsoAt(12.4))).toEqual(recorded(12, 12.4));
  });
});

describe('«До остановки»', () => {
  it('never ends by itself, and records all the time: 2:00 and 0:36 more are 2:36', () => {
    const two = run(120, 'until_stopped');
    expect(endedByTimer(two, testIsoAt(156))).toBeNull();
    expect(endedByStop(two, testIsoAt(156))).toEqual(recorded(156, 156));
    expect(endedByStop(two, testIsoAt(70))).toEqual(recorded(70, 70));
  });

  it('switched to «По таймеру» past the plan is recorded at once with the real time', () => {
    const over = run(20, 'until_stopped');
    expect(endedBySwitch(over, 'planned', testIsoAt(26))).toEqual(recorded(26, 26));
  });

  it('switched from «По таймеру» at 0, before that was seen, had ended there', () => {
    expect(endedBySwitch(run(20), 'until_stopped', testIsoAt(20.1))).toEqual(recorded(20, 20));
  });

  it('switched before 0, or not to «По таймеру», runs on', () => {
    expect(endedBySwitch(run(20, 'until_stopped'), 'planned', testIsoAt(12))).toBeNull();
    expect(endedBySwitch(run(20), 'until_stopped', testIsoAt(12))).toBeNull();
    expect(endedBySwitch(run(20, 'until_stopped'), 'until_stopped', testIsoAt(26))).toBeNull();
  });
});

describe('«Стоп» that records nothing', () => {
  it.each(['planned', 'until_stopped'] as const)('before 5 seconds (%s)', (mode) => {
    for (const at of [0, 4, 4.99]) {
      expect(endedByStop(run(20, mode), testIsoAt(at))).toEqual(not('too_short'));
    }
    expect(endedByStop(run(20, mode), testIsoAt(5))).toEqual(recorded(5, 5));
  });

  it('while the preparation runs, and after the clock was set back', () => {
    for (const at of [-5, -0.001, -7200]) {
      expect(endedByStop(run(20), testIsoAt(at))).toEqual(not('not_begun'));
    }
  });

  it('after more than a day', () => {
    const left = run(20, 'until_stopped');
    expect(endedByStop(left, testIsoAt(86_400))).toEqual(recorded(86_400, 86_400));
    expect(endedByStop(left, testIsoAt(86_401))).toEqual(not('too_long'));
    expect(endedBySwitch(left, 'planned', testIsoAt(86_401))).toEqual(not('too_long'));
  });
});
