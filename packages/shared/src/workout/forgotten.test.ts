import { describe, expect, it } from 'vitest';

import type { CurrentTimer } from '../model/current-timer';
import type { WorkoutExercise } from '../model/workout';
import {
  makeRestTimer,
  makeSetTimer,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  testUuid,
} from '../testing';
import { forgottenOf, isStillAsked, readAskedAbout, writeAskedAbout } from './forgotten';

// What the phone is told ahead of a workout nobody touches (requirements 5.8), on the clock of the wall.

const at = (time: string): string => `2026-01-05T${time}.000Z`;
const LAST = at('19:42:00');
const set = (position: number, doneAt: string | null = null) =>
  makeWorkoutSet({ id: testUuid(300 + position), position, timeSec: 20, doneAt });
/** The timer of the first set of a card with a rest of 1:00 between its sets. */
const running = (
  timer: CurrentTimer,
  sets = [set(0), set(1)],
  own: Partial<WorkoutExercise> = {},
) => {
  const card = makeWorkoutExercise({ type: 'time', restSec: 60, ...own });
  const rules = { isRestOn: true, hasOtherToDo: () => false };
  return { timer, card, sets, block: [{ ...card, sets }], rules };
};

describe('what the question says', () => {
  it('names the set done last, whatever was done after it', () => {
    const sets = [set(0, LAST), set(1, at('19:30:00')), set(2)];
    expect(forgottenOf({ lastActionAt: at('19:50:00') }, sets, null)).toEqual({
      asksAt: at('20:20:00'),
      pausesAt: at('20:25:00'),
      standsAt: at('19:50:00'),
      lastActionAt: at('19:50:00'),
      sets: { kind: 'done', at: LAST },
      end: 'finish',
    });
  });

  it('comes after the rest, and says when there is no set', () => {
    const rest = running(makeRestTimer({ setId: testUuid(300), restEndsAt: at('19:45:00') }));
    expect(forgottenOf({ lastActionAt: LAST }, [set(0), set(1)], rest)).toEqual({
      asksAt: at('20:15:00'),
      pausesAt: at('20:20:00'),
      standsAt: LAST,
      lastActionAt: LAST,
      sets: { kind: 'none' },
      end: 'cancel',
    });
  });

  it('names the set that runs until «Стоп», though others are done, and pauses at the end of its plan', () => {
    const timer = makeSetTimer({ setId: testUuid(300), setStartsAt: LAST });
    const long = { ...set(0), timeSec: 1_200 };
    const sets = [long, set(1, at('19:30:00'))];
    const of = running(timer, sets, { timerMode: 'until_stopped' });
    expect(forgottenOf({ lastActionAt: at('19:41:55') }, sets, of)).toMatchObject({
      asksAt: at('20:32:00'),
      pausesAt: at('20:37:00'),
      standsAt: at('20:02:00'),
      sets: { kind: 'runs', at: LAST },
      end: 'finish',
    });
  });

  it('counts the sets that «По таймеру» does by itself, and names the last of them', () => {
    // The first is over at 19:42:20, the second at 19:43:40.
    const timer = makeSetTimer({ setId: testUuid(300), setStartsAt: LAST, goesOn: true });
    const sets = [set(0), set(1)];
    expect(forgottenOf({ lastActionAt: at('19:41:55') }, sets, running(timer, sets))).toEqual({
      asksAt: at('20:13:40'),
      pausesAt: at('20:18:40'),
      standsAt: at('19:43:40'),
      lastActionAt: at('19:43:40'),
      sets: { kind: 'done', at: at('19:43:40') },
      end: 'finish',
    });
  });
});

describe('a button of the question', () => {
  const workout = { ...makeWorkout({ startedAt: at('19:00:00') }), lastActionAt: LAST };
  const about = { workoutId: workout.id, lastActionAt: LAST };

  it('brings back what it was asked about, and nothing that is none of ours', () => {
    const text = writeAskedAbout(about);
    expect(encodeURIComponent(text)).toBe(text);
    expect(readAskedAbout(text)).toEqual(about);
    for (const text of ['', 'null', '1_1767642120000', workout.id, `${workout.id}_x`]) {
      expect(readAskedAbout(text)).toBeNull();
    }
  });

  it.each([
    ['while it is asked', workout, '20:12:00', true],
    ['while it is paused', workout, '23:00:00', true],
    [
      'after a chain that broke off',
      { ...workout, lastActionAt: at('19:41:00') },
      '20:12:00',
      true,
    ],
    ['before the question, the clock set back', workout, '20:11:59', false],
    ['once something was done', { ...workout, lastActionAt: at('20:13:00') }, '20:50:00', false],
    ['of another workout', { ...workout, id: testUuid(9) }, '20:12:00', false],
    ['when none runs', null, '20:12:00', false],
  ])('%s', (_name, now, time, isAnswer) => {
    expect(isStillAsked(about, now, null, at(time))).toBe(isAnswer);
  });
});
