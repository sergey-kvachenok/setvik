import { describe, expect, it } from 'vitest';

import { withEquipment, withStepChange } from '../exercise/exercise-settings';
import { setsAsRecorded, setsOrNew, switchWeightUnit } from '../exercise/exercise-form';
import { chosenOwnStep, chosenStep } from '../exercise/step-change';
import { cardioFlagsOf } from '../model/cardio-fields';
import { type PlannedSet, plannedSetOf } from '../model/exercise';
import { NO_PROGRAM_DIFFERENCES } from '../model/program';
import { initialSettings } from '../model/user';
import { makeExercise, makeExerciseSet, testUuid } from '../testing';
import {
  differencesLeft,
  exerciseInProgram,
  type OwnInProgram,
  programDifferencesOf,
  setsInProgram,
} from './program-exercise';

const DEFAULTS = initialSettings('ru');
const set = (values: Partial<PlannedSet>, at = 0): PlannedSet =>
  plannedSetOf(makeExerciseSet({ id: testUuid(300 + at), ...values }));
const kg = (weight: number, reps: number) => set({ weight, weightUnit: 'kg', reps });
const lb = (weight: number, reps: number) => set({ weight, weightUnit: 'lb', reps });

/** «Приседания»: with a barbell, 5 × 100×5 and 2:00 of rest. */
const SQUATS = makeExercise({ equipment: 'barbell', restSec: 120 });
const FIVE = Array.from({ length: 5 }, () => kg(100, 5));
const library = { ...SQUATS, sets: FIVE };

type Form = Parameters<typeof programDifferencesOf<PlannedSet>>[2];
const own = (over: Partial<OwnInProgram<PlannedSet>>) => ({
  ...NO_PROGRAM_DIFFERENCES,
  sets: [],
  ...over,
});
/** Of a form that was opened with nothing of the program's own. */
const differences = (form: Partial<Form>, from: Form = library) =>
  programDifferencesOf(from, own({}), { ...from, ...form }, DEFAULTS);
/** The form of an exercise that has `row` of its own, and what differs once it is saved with a change. */
const savedOver = (
  row: OwnInProgram<PlannedSet>,
  change: (form: Form) => Form = (form) => form,
  from: Form = library,
) => {
  const exercise = exerciseInProgram(from, row, DEFAULTS);
  const sets = setsAsRecorded(exercise, setsInProgram(from.sets, row.sets), DEFAULTS);
  return programDifferencesOf(from, row, change({ ...exercise, sets }), DEFAULTS);
};

describe('what differs in a program', () => {
  it('nothing of a form that is saved as it was opened', () => {
    expect(differences({})).toEqual(own({}));
  });

  it('a value that was chosen there and is the one of the library is none', () => {
    // The unit, the timer and the step are what applies to it without a choice.
    expect(
      differences({ weightUnit: 'kg', weightStep: 2.5, weightStepUnit: 'kg', restSec: 120 }),
    ).toEqual(own({}));
    expect(
      differences({ sets: Array.from({ length: 5 }, (_, at) => set(kg(100, 5), at)) }),
    ).toEqual(own({}));
  });

  it('one changed set makes all of them the program’s, and nothing else', () => {
    const sets = [...FIVE.slice(0, 4), kg(105, 3)];
    expect(differences({ sets })).toEqual(own({ sets }));
    expect(differences({ sets: FIVE.slice(0, 4) }).sets).toHaveLength(4);
  });

  it('a set that is not there in the library is one empty set there', () => {
    const none = { ...SQUATS, sets: setsOrNew<PlannedSet>([], () => testUuid(400)) };
    expect(differences({ sets: [set({})] }, none).sets).toEqual([]);
    expect(differences({ sets: [set({}), set({})] }, none).sets).toHaveLength(2);
  });

  it('another unit is one alone: the sets are the same weights, read in it', () => {
    const { sets, ...form } = switchWeightUnit(library, 'lb', DEFAULTS);
    expect(sets[0]).toMatchObject({ weight: 220, weightUnit: 'lb' });
    expect(differences({ ...form, sets })).toEqual(own({ weightUnit: 'lb' }));
    const more = [...sets.slice(0, 4), lb(225, 5)];
    expect(differences({ ...form, sets: more })).toEqual(own({ weightUnit: 'lb', sets: more }));
  });

  it('a step is one when it is not what the exercise has with the program’s equipment', () => {
    // The dumbbells bring their own 2 kg, and no step of the program's.
    const dumbbells = withEquipment(library, 'dumbbell');
    const chosen = { equipment: 'dumbbell', changesEquipment: true } as const;
    expect(differences(dumbbells)).toEqual(own(chosen));
    expect(differences(withStepChange(dumbbells, chosenStep(2), 'kg'))).toEqual(own(chosen));
    const step = { weightStep: 2.5, weightStepUnit: 'kg' } as const;
    expect(differences(withStepChange(dumbbells, chosenStep(2.5), 'kg'))).toEqual(
      own({ ...chosen, ...step }),
    );
    // The library has a step of its own: that of the dumbbells is the program's.
    const five = withStepChange(library, chosenStep(5), 'kg');
    expect(differences(withEquipment(five, 'dumbbell'), five)).toEqual(
      own({ ...chosen, weightStep: 2, weightStepUnit: 'kg' }),
    );
  });

  it('an own step and an own equipment are ones only while they are used', () => {
    const offered = { ownWeightStep: 7.5, weightStepUnit: 'kg', ownEquipment: 'Смит' } as const;
    expect(differences(offered)).toEqual(own({}));
    expect(
      differences({ ...withStepChange(library, chosenOwnStep(7.5), 'kg'), ownEquipment: 'Смит' }),
    ).toEqual(own({ ownWeightStep: 7.5, usesOwnWeightStep: true, weightStepUnit: 'kg' }));
    expect(
      differences({ equipment: null, usesOwnEquipment: true, ownEquipment: 'Смит' }),
    ).toMatchObject({ changesEquipment: true, usesOwnEquipment: true, ownEquipment: 'Смит' });
  });

  it('no equipment over one of the library, and the timer as planned over «До остановки», are said', () => {
    expect(differences(withEquipment(library, null))).toEqual(own({ changesEquipment: true }));
    const plank = {
      ...makeExercise({ type: 'time', timerMode: 'until_stopped' }),
      sets: [set({})],
    };
    expect(differences({ timerMode: null }, plank)).toEqual(own({ timerMode: 'planned' }));
  });

  it('nothing that the exercise does not have, whatever the form still holds of it', () => {
    const push = { ...makeExercise({ type: 'bodyweight' }), sets: [set({})] };
    expect(
      differences({ equipment: 'cable', timerMode: 'until_stopped', distanceUnit: 'mi' }, push),
    ).toEqual(own({}));
  });
});

describe('a save changes only what the user changed', () => {
  // Everything is as the library has it by now, or says nothing in the unit it is in.
  const SAME = own({
    sets: FIVE,
    restSec: 120,
    weightUnit: 'kg',
    equipment: 'barbell',
    changesEquipment: true,
    weightStep: 10,
    weightStepUnit: 'lb',
  });

  it('nothing changed: the row stays as it is', () => {
    expect(savedOver(SAME)).toEqual(SAME);
    expect(savedOver(own({}))).toEqual(own({}));
  });

  it('one part changed: the others stay as they are', () => {
    expect(savedOver(SAME, (form) => ({ ...form, restSec: 60 }))).toEqual({ ...SAME, restSec: 60 });
    const sets = [...FIVE, kg(100, 5)];
    expect(savedOver(SAME, (form) => ({ ...form, sets }))).toEqual({ ...SAME, sets });
    expect(savedOver(SAME, (form) => withStepChange(form, chosenStep(5), 'kg'))).toEqual({
      ...SAME,
      weightStep: 5,
      weightStepUnit: 'kg',
    });
    expect(savedOver(SAME, (form) => withEquipment(form, 'machine'))).toMatchObject({
      equipment: 'machine',
      restSec: 120,
      sets: FIVE,
    });
  });

  it('a value the user changed to that of the library is no difference', () => {
    const row = own({ restSec: 60, equipment: 'cable', changesEquipment: true, sets: [kg(90, 5)] });
    expect(savedOver(row, (form) => ({ ...form, restSec: 120 }))).toEqual({
      ...row,
      restSec: null,
    });
    expect(savedOver(row, (form) => withEquipment(form, 'barbell'))).toEqual(
      own({ restSec: 60, sets: row.sets }),
    );
    expect(savedOver(row, (form) => ({ ...form, sets: FIVE })).sets).toEqual([]);
  });

  it('another unit takes the step of the program, and leaves its sets in what they were typed in', () => {
    const row = own({ weightStep: 5, weightStepUnit: 'kg', sets: [kg(90, 5)] });
    expect(savedOver(row, (form) => switchWeightUnit(form, 'lb', DEFAULTS))).toEqual(
      own({ weightUnit: 'lb', sets: row.sets }),
    );
    // One that waited in the other unit does not come back by itself when that unit is chosen.
    const waits = own({ weightUnit: 'lb', weightStep: 5, weightStepUnit: 'kg' });
    expect(savedOver(waits, (form) => switchWeightUnit(form, 'kg', DEFAULTS))).toEqual(own({}));
  });

  it('own sets with a number the exercise does not record go out as the form has them', () => {
    const planks = { ...makeExercise({ type: 'time' }), sets: [set({ timeSec: 60 })] };
    const row = own({ sets: [kg(100, 5)] });
    const one = { restSec: 60, sets: [set({})] };
    expect(savedOver(row, (form) => ({ ...form, restSec: 60 }), planks)).toEqual(own(one));
    // Also when the library has as many, and nothing entered.
    const none = { ...planks, sets: [set({})] };
    expect(savedOver(row, (form) => ({ ...form, restSec: 60 }), none)).toEqual(own(one));
  });

  it('what waits for a field of cardio stays', () => {
    const timed = { ...makeExercise({ type: 'cardio', ...cardioFlagsOf(['reps']) }), sets: FIVE };
    const row = own({ distanceUnit: 'mi', timerMode: 'until_stopped', restSec: 60 });
    expect(savedOver(row, undefined, timed)).toEqual(row);
    expect(savedOver(row, (form) => ({ ...form, restSec: 30 }), timed)).toEqual({
      ...row,
      restSec: 30,
    });
  });
});

describe('the exercise in the program', () => {
  const inProgram = (over: Partial<OwnInProgram<PlannedSet>>, from = SQUATS) =>
    exerciseInProgram(from, own(over), DEFAULTS);

  it('is the library’s without differences, and follows it where nothing differs', () => {
    expect(inProgram({})).toEqual(SQUATS);
    const changed = withStepChange({ ...SQUATS, note: 'Пояс' }, chosenStep(5), 'kg');
    expect(inProgram({ restSec: 60 }, changed)).toEqual({ ...changed, restSec: 60 });
  });

  it('a step of the program says nothing once the library has the exercise in another unit', () => {
    const step = { weightStep: 5, weightStepUnit: 'kg' } as const;
    expect(inProgram(step)).toMatchObject(step);
    const pounds = withStepChange({ ...SQUATS, weightUnit: 'lb' as const }, chosenStep(10), 'lb');
    expect(inProgram(step, pounds)).toEqual(pounds);
    // In a unit of its own the program keeps it.
    expect(inProgram({ ...step, weightUnit: 'kg' }, pounds)).toMatchObject(step);
  });

  it('offers the own step and the own equipment of the library beside what it uses', () => {
    const more = { ...SQUATS, ownWeightStep: 7.5, weightStepUnit: 'kg', ownEquipment: 'Смит' };
    expect(
      exerciseInProgram(
        more as typeof SQUATS,
        own({ weightStep: 5, weightStepUnit: 'kg', equipment: 'cable', changesEquipment: true }),
        DEFAULTS,
      ),
    ).toMatchObject({
      weightStep: 5,
      ownWeightStep: 7.5,
      equipment: 'cable',
      ownEquipment: 'Смит',
    });
  });
});

describe('what a change of the library leaves of the differences', () => {
  // The example of requirements 3.2: 3 × 60×15 with a rest of 1:00 became «Свой вес».
  it('another type takes the sets and what it does not have; the rest stays', () => {
    const calves = own({
      sets: [kg(60, 15)],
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
