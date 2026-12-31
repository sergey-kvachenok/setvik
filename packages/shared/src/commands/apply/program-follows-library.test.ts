import { isDeepStrictEqual } from 'node:util';

import { describe, expect, it } from 'vitest';

import { cardioFlagsOf } from '../../model/cardio-fields';
import { type ExerciseFields, type PlannedSet, plannedSetOf } from '../../model/exercise';
import { EXERCISE_TYPE } from '../../model/exercise-constants';
import { NO_PROGRAM_DIFFERENCES } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { type UserSettings } from '../../model/user';
import {
  savedSets,
  setsAsRecorded,
  switchDistanceUnit,
  switchType,
  switchWeightUnit,
  setsOrNew,
} from '../../exercise/exercise-form';
import {
  resolveSettings,
  withEquipment,
  withOwnEquipment,
  withStepChange,
  withTimerMode,
} from '../../exercise/exercise-settings';
import {
  hasEquipment,
  hasTime,
  hasWeight,
  isCardio,
  PLANNED_FIELDS,
} from '../../exercise/exercise-type';
import { foreignFields, recordedForm, recordedSets } from '../../exercise/recorded-form';
import { distanceIn, weightIn } from '../../exercise/set-editor';
import { chosenOwnStep, chosenStep } from '../../exercise/step-change';
import {
  differencesOf,
  exerciseInProgram,
  type OwnInProgram,
  programDifferencesOf,
  setsInProgram,
} from '../../program/program-exercise';
import {
  createMemoryModel,
  makeCommand,
  makeExercise,
  makeExerciseForm,
  makeExerciseSet,
  makeProgram,
  makeProgramExercise,
  makeProgramWorkout,
  makeSettings,
  type MemoryModel,
  seededPick,
  TEST_ID,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import type { RowChange } from './row-change';
import { COMMAND_KIND } from '../vocabulary';

// Whatever is saved in the library, in the programs and in the settings of the app, in any order, an exercise of a
// program is the library's with the differences over it, and a save there changes only what the user changed
// (requirements 3.2, 6.3).

const PLACES = [TEST_ID.ProgramExercise, testUuid(201)] as const;
type Form = ExerciseFields & { readonly sets: readonly PlannedSet[] };

const run = (model: MemoryModel, command: Command): void => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`${command.kind}: ${result.refusal}`);
};
const settingsOf = (model: MemoryModel): UserSettings => {
  const settings = model.getSettings();
  if (settings === null) throw new Error('no settings');
  return settings;
};
const libraryOf = (model: MemoryModel): Form => ({
  ...makeExercise(model.getExercise(TEST_ID.Exercise) ?? {}),
  sets: model.getExerciseSets(TEST_ID.Exercise),
});
const ownOf = (model: MemoryModel, id: string): OwnInProgram<PlannedSet> => {
  const [row] = model.rows(TABLE_NAME.ProgramExercises, [id]);
  if (row === undefined) throw new Error('no row');
  return { ...differencesOf(row), sets: model.getProgramExerciseSets([id]) };
};

/** The exercise as it applies, and the numbers of the sets in its units. An own step it does not use is only offered. */
const readAs = (exercise: ExerciseFields, sets: readonly PlannedSet[], defaults: UserSettings) => {
  const settings = { ...resolveSettings(exercise, defaults), ownWeightStep: null };
  const { equipment, usesOwnEquipment, ownEquipment } = exercise;
  const shown = setsAsRecorded(
    exercise,
    setsOrNew(sets, () => ''),
    defaults,
  );
  return {
    type: exercise.type,
    settings,
    equipment: usesOwnEquipment ? ownEquipment : equipment,
    sets: shown.map((set) => PLANNED_FIELDS.map((field) => set[field])),
  };
};
const readInProgram = (
  library: Form,
  { sets, ...own }: OwnInProgram<PlannedSet>,
  defaults: UserSettings,
) => readAs(exerciseInProgram(library, own, defaults), setsInProgram(library.sets, sets), defaults);

type Pick = ReturnType<typeof seededPick>;

/** One change of a form, as a finger makes it. */
const changed = (form: Form, pick: Pick, defaults: UserSettings, newId: () => string): Form => {
  const { weightUnit } = resolveSettings(form, defaults);
  const changes: readonly (() => Form)[] = [
    () => ({ ...form, restSec: [0, 60, 90, 120][pick(4)] ?? null }),
    () => switchWeightUnit(form, pick(2) === 0 ? 'kg' : 'lb', defaults),
    () => switchDistanceUnit(form, pick(2) === 0 ? 'km' : 'mi', defaults),
    () => withTimerMode(form, pick(2) === 0 ? 'planned' : 'until_stopped', defaults),
    () => withEquipment(form, ([null, 'barbell', 'dumbbell'] as const)[pick(3)] ?? null),
    () => (hasEquipment(form) ? withOwnEquipment(form, 'Смит') : form),
    () => withStepChange(form, chosenStep(pick(2) === 0 ? 5 : 2.5), weightUnit),
    () => withStepChange(form, chosenOwnStep(3), weightUnit),
    () => ({ ...form, sets: form.sets.slice(0, 1 + pick(form.sets.length)) }),
    () => ({ ...form, sets: [...form.sets, makeSet(form, pick, weightUnit, newId)] }),
    () => ({ ...form, sets: form.sets.map(() => makeSet(form, pick, weightUnit, newId)) }),
  ];
  return changes[pick(changes.length)]?.() ?? form;
};
const makeSet = (
  form: ExerciseFields,
  pick: Pick,
  unit: 'kg' | 'lb',
  newId: () => string,
): PlannedSet => {
  const set = makeExerciseSet({
    id: newId(),
    reps: 5 + pick(3),
    timeSec: 30 * (1 + pick(3)),
    ...weightIn(10 * (1 + pick(5)), unit),
    ...distanceIn(1 + pick(5), pick(2) === 0 ? 'km' : 'mi'),
  });
  return recordedForm({ ...form, sets: [plannedSetOf(set)] }).sets[0] ?? set;
};

const saveLibrary = (model: MemoryModel, pick: Pick, newId: () => string): void => {
  const defaults = settingsOf(model);
  let form = libraryOf(model);
  if (pick(4) === 0) {
    const type = Object.values(EXERCISE_TYPE)[pick(5)] ?? EXERCISE_TYPE.WeightReps;
    form = switchType(form, type, false);
  }
  const fields = ([['time'], ['distance'], ['distance', 'time', 'reps']] as const)[pick(3)] ?? [];
  if (form.type === EXERCISE_TYPE.Cardio) form = { ...form, ...cardioFlagsOf(fields) };
  form = changed(form, pick, defaults, newId);
  const { sets, ...fieldsOf } = recordedForm(form);
  const own = makeExerciseForm({ ...fieldsOf, sets: sets.map(plannedSetOf) });
  run(model, makeCommand(COMMAND_KIND.SaveExercise, own));
};
type Part = keyof OwnInProgram<PlannedSet>;
const NONE: OwnInProgram<PlannedSet> = { ...NO_PROGRAM_DIFFERENCES, sets: [] };
/** The differences that go together. */
const PARTS: readonly (readonly Part[])[] = [
  ['weightUnit'],
  ['distanceUnit'],
  ['timerMode'],
  ['restSec'],
  ['weightStep', 'weightStepUnit', 'ownWeightStep', 'usesOwnWeightStep'],
  ['equipment', 'ownEquipment', 'usesOwnEquipment', 'changesEquipment'],
  ['sets'],
];
type Own = OwnInProgram<PlannedSet>;
const partOf = (own: Own, part: readonly Part[]) => part.map((field) => own[field]);
/** The parts the save changed, that say something now. */
const changedParts = (own: Own, before: Own) =>
  PARTS.filter((part) => {
    const said = JSON.stringify(partOf(own, part));
    return [before, NONE].every((other) => said !== JSON.stringify(partOf(other, part)));
  });
const without = (own: Own, part: readonly Part[]): Own => ({
  ...own,
  ...Object.fromEntries(part.map((field) => [field, NONE[field]])),
});

describe('an exercise of a program', () => {
  /** What has to come up among the random gestures of all the seeds. */
  const seen = new Set<string>();

  const saveProgram = (model: MemoryModel, id: string, pick: Pick, newId: () => string): void => {
    const defaults = settingsOf(model);
    const inLibrary = libraryOf(model);
    // Its sets get ids of their own, as they may be stored in the program.
    const sets = inLibrary.sets.map((set) => ({ ...plannedSetOf(set), id: newId() }));
    const library = { ...inLibrary, sets: setsOrNew(sets, newId) };
    const before = ownOf(model, id);
    // «Взять настройки из библиотеки»: the form is one of a program with nothing of its own.
    const isTaken = pick(6) === 0;
    const own = isTaken ? NONE : { ...before, sets: before.sets.map(plannedSetOf) };
    const exercise = exerciseInProgram(library, own, defaults);
    const inProgram = setsInProgram(library.sets, own.sets);
    const opened = { ...exercise, sets: setsAsRecorded(exercise, inProgram, defaults) };
    const save = (form: Form): readonly RowChange[] => {
      const { sets, ...differences } = programDifferencesOf(library, own, form, defaults);
      const payload = { id, ...differences, sets: [...sets] };
      const result = model.execute(makeCommand(COMMAND_KIND.SaveProgramExercise, payload));
      if (!result.ok) throw new Error(result.refusal);
      return result.changes;
    };
    // A form nobody changed writes nothing, or takes everything with the settings of the library.
    const written = save(recordedForm(opened));
    expect(ownOf(model, id)).toEqual(isTaken ? NONE : before);
    if (!isTaken) expect(written).toEqual([]);
    const isKept = (part: readonly Part[]) =>
      isDeepStrictEqual(
        readInProgram(library, own, defaults),
        readInProgram(library, without(own, part), defaults),
      ) && partOf(own, part).some((value, at) => value !== partOf(NONE, part)[at]);
    for (const part of PARTS) if (isKept(part)) seen.add(`${part[0] ?? ''} that changes nothing`);

    const once = changed(opened, pick, defaults, newId);
    const form = pick(2) === 0 ? once : changed(once, pick, defaults, newId);
    const saved = recordedForm({ ...form, sets: savedSets(exercise, inProgram, defaults, form) });
    save(saved);
    const after = ownOf(model, id);
    const stored = { ...after, sets: after.sets.map(plannedSetOf) };
    const read = readInProgram(library, stored, defaults);
    // What was saved is what is read, and each thing that the save says anew changes something of the library's.
    expect(read).toEqual(readAs(saved, saved.sets, defaults));
    for (const part of changedParts(stored, own)) {
      expect(readInProgram(library, without(stored, part), defaults)).not.toEqual(read);
    }
    // A part that is read as before is the row's as it was: these three depend on nothing else.
    for (const field of ['restSec', 'timerMode', 'distanceUnit'] as const) {
      const [was, is] = [exercise, saved].map((one) => resolveSettings(one, defaults)[field]);
      if (was === is) expect(stored[field]).toBe(own[field]);
    }
    for (const field of Object.keys(stored) as (keyof typeof stored)[]) {
      const none =
        field === 'sets'
          ? stored.sets.length === 0
          : stored[field] === NO_PROGRAM_DIFFERENCES[field];
      if (!none) seen.add(field);
    }
  };

  /** What is read when something else than the program changed. */
  const expectFollows = (model: MemoryModel, id: string, before: ReturnType<typeof ownOf>) => {
    const defaults = settingsOf(model);
    const library = libraryOf(model);
    const own = ownOf(model, id);
    const exercise = exerciseInProgram(library, own, defaults);
    const [ofProgram, ofLibrary] = [exercise, library].map((one) => resolveSettings(one, defaults));
    // Of a field cardio records no more only the numbers go: its unit and the timer wait for it.
    expect(recordedSets(library, own.sets)).toEqual(own.sets);
    if (!isCardio(library)) expect(foreignFields({ ...exercise, ...own })).toEqual([]);
    expect(exercise.type).toBe(library.type);
    expect(exercise.name).toBe(library.name);
    expect(ofProgram?.restSec).toBe(own.restSec ?? ofLibrary?.restSec);
    if (hasWeight(library)) {
      expect(ofProgram?.weightUnit).toBe(own.weightUnit ?? ofLibrary?.weightUnit);
    }
    if (hasTime(library)) {
      expect(ofProgram?.timerMode).toBe(own.timerMode ?? ofLibrary?.timerMode);
    }
    if (own.sets.length === 0) {
      expect(setsInProgram(library.sets, own.sets)).toBe(library.sets);
    }
    // One of the program in another unit waits, and the library's applies.
    const isPlain = own.weightUnit === null && !own.changesEquipment;
    if (own.weightStepUnit !== ofProgram?.weightUnit && isPlain) {
      expect(ofProgram?.weightStep).toBe(ofLibrary?.weightStep);
    }
    // Nothing comes to a program by itself.
    expect(own.restSec).toBe(before.restSec);
    if (before.sets.length === 0) expect(own.sets).toEqual([]);
  };

  it('is the library with what differs over it, after any saves of both and of the settings', () => {
    for (let seed = 1; seed <= 24; seed += 1) {
      const pick = seededPick(seed);
      let last = 1000;
      const newId = () => testUuid((last += 1));
      const model = createMemoryModel({
        [TABLE_NAME.UserSettings]: [makeSettings()],
        [TABLE_NAME.Exercises]: [makeExercise()],
        [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
        [TABLE_NAME.Programs]: [makeProgram()],
        [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
        [TABLE_NAME.ProgramExercises]: PLACES.map((id, position) =>
          makeProgramExercise({ id, position }),
        ),
      });
      for (let step = 0; step < 150; step += 1) {
        const id = PLACES[pick(PLACES.length)] ?? PLACES[0];
        const before = PLACES.map((one) => ownOf(model, one));
        const gesture = pick(5);
        if (gesture < 3) saveProgram(model, id, pick, newId);
        else if (gesture === 3) saveLibrary(model, pick, newId);
        else {
          const { weightUnit, defaultRestSec } = settingsOf(model);
          const other = weightUnit === 'kg' ? ('lb' as const) : ('kg' as const);
          run(
            model,
            makeCommand(COMMAND_KIND.UpdateSettings, {
              weightUnit: other,
              defaultRestSec: defaultRestSec === 90 ? 120 : 90,
            }),
          );
        }
        for (const [at, one] of PLACES.entries()) {
          const was = before[at];
          if (gesture >= 3 && was !== undefined) expectFollows(model, one, was);
          // A save in one place is no save in the other.
          if (gesture < 3 && one !== id) expect(ownOf(model, one)).toEqual(was);
        }
      }
    }
    expect(seen).toEqual(
      new Set([
        ...Object.keys(NONE),
        ...PARTS.map(([field = '']) => `${field} that changes nothing`),
      ]),
    );
  });
});
