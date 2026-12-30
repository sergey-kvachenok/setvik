import { describe, expect, it } from 'vitest';

import { cardioFlagsOf } from '../model/cardio-fields';
import { type PlannedSet, plannedSetOf } from '../model/exercise';
import { NO_PROGRAM_DIFFERENCES } from '../model/program';
import { makeExercise, makeExerciseSet } from '../testing';
import { differencesLeft } from './differences-left';
import type { OwnInProgram } from './program-exercise';

const set = (values: Partial<PlannedSet>): PlannedSet => plannedSetOf(makeExerciseSet(values));
const own = (over: Partial<OwnInProgram<PlannedSet>>) => ({
  ...NO_PROGRAM_DIFFERENCES,
  sets: [],
  ...over,
});
const SQUATS = makeExercise({ equipment: 'barbell', restSec: 120 });

describe('what a change of the library leaves of the differences', () => {
  // The example of requirements 3.2: 3 × 60×15 with a rest of 1:00 became «Свой вес».
  it('another type takes the sets and what it does not have; the rest stays', () => {
    const calves = own({
      sets: [set({ weight: 60, weightUnit: 'kg', reps: 15 })],
      restSec: 60,
      equipment: 'machine',
      changesEquipment: true,
      weightUnit: 'lb',
      weightStep: 5,
      weightStepUnit: 'lb',
    });
    const left = differencesLeft(calves, SQUATS, makeExercise({ type: 'bodyweight' }));
    expect(left).toEqual(
      own({ restSec: 60, weightUnit: 'lb', weightStep: 5, weightStepUnit: 'lb' }),
    );
    expect(differencesLeft(calves, SQUATS, makeExercise({ type: 'time' }))).toEqual(
      own({ restSec: 60 }),
    );
  });

  const run = makeExercise({ type: 'cardio', ...cardioFlagsOf(['distance', 'time']) });
  const five = set({ distance: 5, distanceUnit: 'km', timeSec: 1800 });

  it('a field of cardio that is gone takes only its number', () => {
    const runs = own({ sets: [five], distanceUnit: 'mi', timerMode: 'until_stopped' });
    const timed = { ...run, ...cardioFlagsOf(['time']) };
    expect(differencesLeft(runs, run, timed)).toEqual({
      ...runs,
      sets: [{ ...five, distance: null, distanceUnit: null }],
    });
  });

  it('sets that are left with no number are the library’s again; one number keeps all of them', () => {
    const far = set({ distance: 5, distanceUnit: 'km' });
    const timed = { ...run, ...cardioFlagsOf(['time']) };
    const runs = own({ sets: [far, far], distanceUnit: 'mi', restSec: 60 });
    expect(differencesLeft(runs, run, timed)).toEqual({ ...runs, sets: [] });
    const one = differencesLeft({ ...runs, sets: [far, five] }, run, timed);
    expect(one.sets).toMatchObject([
      { distance: null, timeSec: null },
      { distance: null, timeSec: 1800 },
    ]);
  });

  it('anything else takes nothing', () => {
    const runs = own({ sets: [five], distanceUnit: 'mi' });
    const more = { ...run, ...cardioFlagsOf(['distance', 'time', 'reps']), restSec: 30 };
    expect(differencesLeft(runs, run, more)).toEqual(runs);
  });
});
