import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES } from '../../exercise/set-editor';
import type { SideReps } from '../../model/exercise';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise, WorkoutSet } from '../../model/workout';
import {
  besideLastAction,
  createMemoryModel,
  DEADLIFT,
  inverseOf,
  makeArchivedExercise,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeExerciseEdits,
  makeExerciseEditSet,
  makeExerciseForm,
  makeHistory,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  SQUAT,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import { startSets } from '../../workout/entry';
import { pastTimesOf } from '../../workout/past-times';
import { type Command, parseCommand, type PayloadOf } from '../command';
import { COMMAND_PAYLOADS } from '../payloads';
import { storedCardOf } from '../payloads/workout';
import { COMMAND_KIND } from '../vocabulary';

// «Стороны» in «⋯» of the running workout (requirements 5.5, «5.2б»), and the gestures on a card with the sides apart.

const { UserSettings, Exercises, ExerciseEdits, ExerciseEditSets, ArchivedExercises } = TABLE_NAME;
const { Workouts, WorkoutExercises, WorkoutSets, CurrentTimer } = TABLE_NAME;
const [CARD, OTHER] = [TEST_ID.WorkoutExercise, testUuid(250)];
const EDITS = testUuid(260);
const setId = (at: number) => testUuid(300 + at);

type Row = Partial<WorkoutSet>;
const rows = (sets: readonly Row[], first = 0, workoutExerciseId: string = CARD) =>
  sets.map((set, at) =>
    makeWorkoutSet({ id: setId(first + at), workoutExerciseId, position: at, weight: 20, ...set }),
  );
const sides = (repsLeft: number | null, repsRight: number | null): SideReps => ({
  repsLeft,
  repsRight,
});
const done = { doneAt: testIsoAt(0) };

/** The exercise with these sets as the first card, and once more as the second one, with a set of 20×12. */
const workoutOf = (
  sets: readonly Row[],
  card: Partial<WorkoutExercise> = {},
  more: MemorySeed = {},
): MemoryModel =>
  createMemoryModel(
    {
      [UserSettings]: [makeSettings()],
      [Exercises]: [makeExercise({ sides: card.sides === 'apart' ? 'apart' : null })],
      [Workouts]: [makeWorkout()],
      [WorkoutExercises]: [
        makeWorkoutExercise(card),
        makeWorkoutExercise({ id: OTHER, position: 1 }),
      ],
      [WorkoutSets]: [...rows(sets), ...rows([{ reps: 12 }], 10, OTHER)],
      ...more,
    },
    makeCatalog(1, SQUAT, DEADLIFT),
  );
const switchTo = (to: WorkoutExercise['sides'], id: string = CARD) =>
  makeCommand(COMMAND_KIND.ChangeWorkoutSides, { id, sides: to, editsId: EDITS });
const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const undoOf = (model: MemoryModel, command: Command): Command => {
  const undo = run(model, command);
  if (undo === null) throw new Error('no «Отменить»');
  return undo;
};
/** The repetitions of the sets of a card: one number, or the left and the right. */
const reps = (model: MemoryModel, id: string = CARD) =>
  model
    .getWorkoutSets([id])
    .map((set) =>
      set.repsLeft === null && set.repsRight === null ? set.reps : [set.repsLeft, set.repsRight],
    );
const refused = (refusal: string) => ({ ok: false, refusal });
const complete = (at: number, second = 1) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: setId(at), doneAt: testIsoAt(second) });
const edit = (at: number, values: Omit<PayloadOf<typeof COMMAND_KIND.EditWorkoutSet>, 'id'>) =>
  makeCommand(COMMAND_KIND.EditWorkoutSet, { id: setId(at), ...values });

describe('the sides switched in the workout', () => {
  it('apart: every set not done has its number on both at once, the library follows, no other card does', () => {
    const model = workoutOf([
      { isWarmUp: true, reps: 5, ...done },
      { isWarmUp: true, position: 1, reps: 3 },
      { position: 0, reps: 10, ...done },
      { position: 1, reps: 10 },
      { position: 2, reps: null },
    ]);
    const undo = run(model, switchTo('apart'));
    // The done ones keep what was recorded.
    expect([reps(model), reps(model, OTHER)]).toEqual([[5, [3, 3], 10, [10, 10], null], [12]]);
    expect(model.getWorkoutSet(setId(3))).toMatchObject({ reps: null, weight: 20 });
    expect(model.getWorkoutExercise(CARD)?.sides).toBe('apart');
    expect(model.getWorkoutExercise(OTHER)?.sides).toBe('together');
    expect(model.getExercise(TEST_ID.Exercise)?.sides).toBe('apart');
    // Nothing is lost by it.
    expect(undo).toBeNull();
  });

  it('together: the weaker side stays of a set not done, or its only number, and «Отменить» brings back the numbers and the setting', () => {
    const toDo = [sides(10, 8), sides(10, null), sides(null, 7), sides(null, null)];
    const model = workoutOf(
      [
        { ...sides(6, 6), isWarmUp: true, ...done },
        { ...sides(5, 4), isWarmUp: true },
        ...toDo.map((set, position) => ({ ...set, position })),
      ],
      { sides: 'apart' },
    );
    const before = besideLastAction(model.domainState());
    const undo = undoOf(model, switchTo('together'));
    expect(reps(model)).toEqual([[6, 6], 4, 8, 10, 7, null]);
    expect(model.getExercise(TEST_ID.Exercise)?.sides).toBeNull();
    run(model, undo);
    expect(besideLastAction(model.domainState())).toEqual(before);
    expect(model.execute(undo)).toEqual(refused('edits_changed'));
  });

  it('5 and 5 are done and the sides are together again: the first stays 5/5, the next ones have one number', () => {
    const model = workoutOf([{ ...sides(5, 5), ...done }, sides(5, 5)], { sides: 'apart' });
    const undo = undoOf(model, switchTo('together'));
    expect(reps(model)).toEqual([[5, 5], 5]);
    // Back and forth, each done set stays in its own kind.
    run(model, complete(1));
    run(model, switchTo('apart'));
    expect(reps(model)).toEqual([[5, 5], 5]);
    expect(model.execute(undo)).toEqual(refused('edits_changed'));
  });

  it('is undone but for the numbers that were changed, done or added since', () => {
    const model = workoutOf([sides(10, 8), sides(10, 8), sides(10, 8), sides(10, 8)], {
      sides: 'apart',
    });
    const undo = undoOf(model, switchTo('together'));
    run(model, edit(1, { reps: 9 }));
    run(model, complete(2));
    run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(3) }));
    run(model, makeCommand(COMMAND_KIND.AddWorkoutSet, { id: setId(5), workoutExerciseId: CARD }));
    run(model, undo);
    expect(reps(model)).toEqual([
      [10, 8],
      [9, 9],
      // Done since: it keeps the one number it was recorded with.
      8,
      [8, 8],
    ]);
    expect(model.getWorkoutExercise(CARD)?.sides).toBe('apart');
  });

  it('is undone though every set of the card is done: the setting is as it was, and no set changes', () => {
    const model = workoutOf([{ ...sides(10, 8), ...done }], { sides: 'apart' });
    const before = besideLastAction(model.domainState());
    const undo = undoOf(model, switchTo('together'));
    expect(reps(model)).toEqual([[10, 8]]);
    run(model, undo);
    expect(besideLastAction(model.domainState())).toEqual(before);
  });

  it('works during the rest of another exercise, and leaves the rest alone', () => {
    const model = workoutOf(
      [{ reps: 10 }],
      {},
      { [CurrentTimer]: [makeRestTimer({ setId: setId(10) })] },
    );
    const timer = model.getCurrentTimer();
    run(model, switchTo('apart'));
    expect(reps(model)).toEqual([[10, 10]]);
    expect(model.getCurrentTimer()).toEqual(timer);
  });

  it('to what the card has changes nothing, and an exercise with a time has none', () => {
    const model = workoutOf([{ reps: 10 }]);
    expect(model.execute(switchTo('together'))).toEqual({ ok: true, changes: [] });
    const plank = workoutOf([{ weight: null, timeSec: 20 }], { type: 'time' });
    expect(plank.execute(switchTo('apart'))).toEqual(refused('value_not_recorded'));
    expect(model.execute(switchTo('apart', testUuid(999)))).toEqual(
      refused('workout_card_not_found'),
    );
  });

  it('leaves an exercise alone that has no sides in the library any more', () => {
    const model = workoutOf([{ reps: 10 }], {}, { [Exercises]: [makeExercise({ type: 'time' })] });
    run(model, switchTo('apart'));
    expect(model.getExercise(TEST_ID.Exercise)).toEqual(makeExercise({ type: 'time' }));
    const undo = undoOf(model, switchTo('together'));
    run(model, undo);
    expect(model.getExercise(TEST_ID.Exercise)).toEqual(makeExercise({ type: 'time' }));
  });
});

describe('the switch of a catalog exercise', () => {
  const ofCatalog = (to: WorkoutExercise['sides'], more: MemorySeed = {}) =>
    workoutOf(
      [to === 'apart' ? sides(10, 8) : { reps: 10 }],
      { exerciseId: null, exerciseSlug: SQUAT.slug, sides: to },
      { [Exercises]: [makeExercise()], ...more },
    );
  const edits = makeExerciseEdits({ sides: 'apart' });

  it('writes its first edit, and «Вместе» leaves no row that says nothing', () => {
    const model = ofCatalog('together');
    run(model, switchTo('apart'));
    expect(model.getExerciseEdits(SQUAT.slug)).toEqual({ ...edits, id: EDITS });
    run(model, switchTo('together'));
    expect(model.getExerciseEdits(SQUAT.slug)).toBeNull();
  });

  it('«Отменить» brings back the very row that went', () => {
    const model = ofCatalog('apart', { [ExerciseEdits]: [edits] });
    const before = besideLastAction(model.domainState());
    const undo = undoOf(model, switchTo('together'));
    expect(model.getExerciseEdits(SQUAT.slug)).toBeNull();
    run(model, undo);
    expect(besideLastAction(model.domainState())).toEqual(before);
  });

  it('keeps every other edit and the sets, in the archive too', () => {
    const more = {
      [ExerciseEdits]: [{ ...edits, note: 'Хват уже', sides: null }],
      [ExerciseEditSets]: [makeExerciseEditSet({ reps: 12 })],
      [ArchivedExercises]: [makeArchivedExercise()],
    };
    const model = ofCatalog('together', more);
    run(model, switchTo('apart'));
    expect(model.rows(ExerciseEdits)).toEqual([{ ...edits, note: 'Хват уже' }]);
    const before = besideLastAction(model.domainState());
    const undo = undoOf(model, switchTo('together'));
    expect(model.rows(ExerciseEdits)).toEqual(more[ExerciseEdits]);
    expect(model.rows(ExerciseEditSets)).toEqual(more[ExerciseEditSets]);
    run(model, undo);
    expect(besideLastAction(model.domainState())).toEqual(before);
  });

  it('its «Отменить» leaves a library that was not written by it, or was chosen anew since', () => {
    // The form of the library said «Вместе» while the workout ran.
    const early = ofCatalog('apart');
    run(early, undoOf(early, switchTo('together')));
    expect([reps(early), early.getExerciseEdits(SQUAT.slug)]).toEqual([[[10, 8]], null]);
    const later = ofCatalog('apart', { [ExerciseEdits]: [edits] });
    const undo = undoOf(later, switchTo('together'));
    const anew = { ...edits, id: testUuid(270) };
    run(later, makeCommand(COMMAND_KIND.SaveCatalogExercise, { ...anew, sets: [] }));
    run(later, undo);
    expect([reps(later), later.rows(ExerciseEdits)]).toEqual([[[10, 8]], [anew]]);
  });
});

describe('the next workout', () => {
  /** The repetitions a new card starts with: the last time of the exercise, or its plan of 20×10. */
  const startOf = (now: WorkoutExercise['sides'], last: readonly SideReps[] | number | null) => {
    const exercise = makeExercise({ sides: now === 'apart' ? 'apart' : null });
    const past = typeof last === 'number' ? [{ reps: last }] : (last ?? []);
    const cards = [{ key: TEST_ID.Exercise, sets: past.map((set) => ({ weight: 20, ...set })) }];
    const model = createMemoryModel({
      ...makeHistory(last === null ? [] : [{ workout: { localDay: '2026-01-01' }, cards }]),
      [UserSettings]: [makeSettings()],
      [Exercises]: [exercise],
    });
    const plan = [{ ...EMPTY_SET_VALUES, weight: 20, weightUnit: 'kg' as const, reps: 10 }];
    const times = pastTimesOf(exercise, model.getPastSets([TEST_ID.Exercise]));
    const id = testUuid(290);
    const { numbersFrom, sets } = startSets({ past: times, library: plan }, () => setId(20));
    run(
      model,
      makeCommand(COMMAND_KIND.StartWorkout, {
        id: TEST_ID.Workout,
        startedAt: testIsoAt(0),
        localDay: '2026-01-05',
      }),
    );
    run(
      model,
      makeCommand(COMMAND_KIND.AddWorkoutExercise, {
        id,
        workoutId: TEST_ID.Workout,
        exerciseSlug: null,
        exerciseId: TEST_ID.Exercise,
        numbersFrom,
        sets,
        warmUp: [],
      }),
    );
    return [model.getWorkoutExercise(id)?.sides, reps(model, id)];
  };

  it('starts in the sides the library says by then, whichever way the last time and the plan are', () => {
    expect(startOf('apart', [sides(10, 8)])).toEqual(['apart', [[10, 8]]]);
    expect(startOf('apart', 9)).toEqual(['apart', [[9, 9]]]);
    expect(startOf('apart', null)).toEqual(['apart', [[10, 10]]]);
    expect(startOf('together', [sides(10, 8)])).toEqual(['together', [8]]);
  });

  it('alone follows the form of the library: the workout that runs stays as it was begun', () => {
    const model = workoutOf([sides(10, 8)], { sides: 'apart' });
    const { [WorkoutExercises]: cards, [WorkoutSets]: sets } = model.domainState();
    run(model, makeCommand(COMMAND_KIND.SaveExercise, makeExerciseForm({ sides: null })));
    expect(model.getExercise(TEST_ID.Exercise)?.sides).toBeNull();
    expect(model.domainState()).toMatchObject({ [WorkoutExercises]: cards, [WorkoutSets]: sets });
  });
});

describe('a done set keeps the kind it was recorded in', () => {
  /** A done set and one to do, on a card that says the other sides by now. */
  const APART_DONE = { ...sides(10, 8), ...done };
  const together = () => workoutOf([APART_DONE, { reps: 8 }]);
  const apart = () => workoutOf([{ reps: 10, ...done }, sides(10, 10)], { sides: 'apart' });
  const remove = (at: number) => makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(at) });

  it('is corrected in it, though the card has one number now', () => {
    const model = together();
    run(model, edit(0, { repsRight: 9 }));
    run(model, edit(0, { weight: 22.5 }));
    expect(model.getWorkoutSet(setId(0))).toMatchObject({ weight: 22.5, ...sides(10, 9), ...done });
    expect(model.execute(edit(0, { reps: 9 }))).toEqual(refused('value_not_recorded'));
    // One to do is of the card.
    expect(model.execute(edit(1, { repsLeft: 9 }))).toEqual(refused('value_not_recorded'));
  });

  it('is corrected in it, though the card has the sides apart now', () => {
    const model = apart();
    run(model, edit(0, { reps: 9 }));
    expect(reps(model)).toEqual([9, [10, 10]]);
    expect(model.execute(edit(0, { repsLeft: 9 }))).toEqual(refused('value_not_recorded'));
    expect(model.execute(edit(1, { reps: 9 }))).toEqual(refused('value_not_recorded'));
  });

  it('loses no repetitions by an edit, nor comes to be of the other kind', () => {
    const none = refused('workout_set_incomplete');
    const model = together();
    expect(model.execute(edit(0, sides(null, null)))).toEqual(none);
    expect(model.execute(edit(0, { ...sides(null, null), reps: 8 }))).toEqual(none);
    expect(reps(model)).toEqual([[10, 8], 8]);
    const plain = apart();
    expect(plain.execute(edit(0, { reps: null }))).toEqual(none);
    expect(plain.execute(edit(0, { reps: null, ...sides(10, 10) }))).toEqual(none);
    expect(reps(plain)).toEqual([10, [10, 10]]);
  });

  it('of the body weight has its added weight emptied to 0, and keeps its repetitions', () => {
    const model = workoutOf([APART_DONE], { type: 'bodyweight' });
    run(model, edit(0, { weight: null }));
    expect(model.getWorkoutSet(setId(0))).toMatchObject({ weight: 0, ...sides(10, 8) });
  });

  it('is repeated by «+ Подход» in the sides the card has now, and stays as it is', () => {
    const add = makeCommand(COMMAND_KIND.AddWorkoutSet, { id: setId(5), workoutExerciseId: CARD });
    const model = workoutOf([APART_DONE]);
    run(model, add);
    expect(reps(model)).toEqual([[10, 8], 8]);
    const plain = workoutOf([{ reps: 10, ...done }], { sides: 'apart' });
    run(plain, add);
    expect(reps(plain)).toEqual([10, [10, 10]]);
  });

  it.each([
    ['together', 'apart', { reps: 10 }, 10],
    ['apart', 'together', sides(10, 8), [10, 8]],
  ] as const)(
    'comes back exactly as it was when it was deleted %s and the sides are %s by then',
    (was, now, numbers, kept) => {
      const rowsThen = [
        { ...numbers, isWarmUp: true, ...done },
        { ...numbers, position: 0, ...done },
        { reps: null, position: 1 },
      ];
      const model = workoutOf(rowsThen, { sides: was });
      const doneRows = () => [setId(0), setId(1)].map((id) => model.getWorkoutSet(id));
      const before = doneRows();
      const backs = [undoOf(model, remove(0)), undoOf(model, remove(1))];
      run(model, switchTo(now));
      for (const back of backs) run(model, back);
      expect(reps(model)).toEqual([kept, kept, null]);
      expect(doneRows()).toEqual(before);
    },
  );

  it('«Готово» fills the later sets to do in their own kind, and passes the done ones by', () => {
    const model = workoutOf([{ reps: 6 }, APART_DONE, { reps: null }, { reps: 4 }]);
    run(model, complete(0));
    expect(reps(model)).toEqual([6, [10, 8], 6, 4]);
    const other = workoutOf([sides(6, 5), { reps: 10, ...done }, sides(7, null)], {
      sides: 'apart',
    });
    run(other, complete(0));
    expect(reps(other)).toEqual([[6, 5], 10, [7, 5]]);
  });

  it('goes to the history as it is, and «Отменить» of the finish brings every row back', () => {
    const model = together();
    const before = model.domainState();
    const finish = makeCommand(COMMAND_KIND.FinishWorkout, {
      id: TEST_ID.Workout,
      finishedAt: testIsoAt(60),
      isLeft: false,
      lineup: null,
    });
    const undo = parseCommand(undoOf(model, finish));
    expect(reps(model)).toEqual([[10, 8], 8]);
    if (!undo.ok) throw new Error('the «Отменить» is no command');
    run(model, undo.command);
    expect(model.domainState()).toEqual(before);
  });

  it('comes back by no restore without the repetitions that say its kind', () => {
    const isTaken = (values: Row, card: Partial<WorkoutExercise> = {}) =>
      COMMAND_PAYLOADS[COMMAND_KIND.RestoreWorkoutExercise].safeParse({
        card: storedCardOf(makeWorkoutExercise(card), rows([values])),
        timer: null,
        replacedById: null,
        superset: [],
      }).success;
    expect([isTaken(done), isTaken(done, { type: 'bodyweight' })]).toEqual([false, false]);
    expect(isTaken({ ...done, reps: 8 })).toBe(true);
    expect(isTaken({ ...done, ...sides(8, 8) })).toBe(true);
    // One to do may have none yet, and one that is timed records none.
    expect(isTaken({})).toBe(true);
    expect(isTaken({ ...done, weight: null, timeSec: 20 }, { type: 'time' })).toBe(true);
    const model = together();
    const emptied = { ...makeWorkoutSet({ id: setId(5), ...done }), timer: null, endedRest: null };
    expect(model.execute(makeCommand(COMMAND_KIND.RestoreWorkoutSet, emptied))).toEqual(
      refused('workout_set_incomplete'),
    );
  });
});

describe('a card with the sides apart', () => {
  const apartOf = (sets: readonly Row[], more: MemorySeed = {}) =>
    workoutOf(sets, { sides: 'apart' }, more);

  it('«Готово» waits for both sides, records both and only then begins the rest', () => {
    const model = apartOf([
      sides(10, null),
      sides(10, null),
      { ...sides(6, 6) },
      sides(null, null),
    ]);
    expect(model.execute(complete(0))).toEqual(refused('workout_set_incomplete'));
    expect(model.getCurrentTimer()).toBeNull();
    // A number changes its own side of its own set.
    run(model, edit(0, { repsRight: 8 }));
    expect(reps(model)).toEqual([[10, 8], [10, null], [6, 6], null]);
    run(model, complete(0));
    // The side that was empty is filled in the later sets, and no number that is there is touched.
    expect(reps(model)).toEqual([
      [10, 8],
      [10, 8],
      [6, 6],
      [10, 8],
    ]);
    expect(model.getCurrentTimer()).toMatchObject({ setId: setId(0) });
  });

  it('in a superset is done by one «Готово», and then the other exercise has its turn, with no rest between', () => {
    const superset = [
      makeWorkoutExercise({ sides: 'apart' }),
      makeWorkoutExercise({ id: OTHER, position: 1, isWithPrevious: true }),
    ];
    const model = apartOf([sides(10, 8), sides(10, 8)], { [WorkoutExercises]: superset });
    run(model, complete(0));
    expect(model.getWorkoutSet(setId(0))).toMatchObject({ ...sides(10, 8), doneAt: testIsoAt(1) });
    expect(model.getCurrentTimer()).toBeNull();
    run(model, complete(10, 2));
    expect(model.getCurrentTimer()).toMatchObject({ setId: setId(10) });
  });

  it('a set takes the numbers of its own kind only, and a done one loses neither', () => {
    const model = apartOf([{ ...sides(10, 8), ...done }]);
    expect(model.execute(edit(0, { reps: 9 }))).toEqual(refused('value_not_recorded'));
    expect(model.execute(edit(10, { repsLeft: 9 }))).toEqual(refused('value_not_recorded'));
    expect(model.execute(edit(0, { repsLeft: null }))).toEqual(refused('workout_set_incomplete'));
    run(model, edit(0, { repsRight: 9 }));
    expect(reps(model)).toEqual([[10, 9]]);
  });

  it('«+ Подход» repeats both sides, and «+ Разминка» gives both one number', () => {
    const model = apartOf([{ ...sides(10, 8), weight: 100 }]);
    run(model, makeCommand(COMMAND_KIND.AddWorkoutSet, { id: setId(1), workoutExerciseId: CARD }));
    run(model, makeCommand(COMMAND_KIND.AddWarmUp, { id: CARD, setIds: [setId(2), setId(3)] }));
    expect(reps(model)).toEqual([
      [10, 10],
      [5, 5],
      [10, 8],
      [10, 8],
    ]);
  });

  it('numbers taken after a switch are as the sides are then', () => {
    const values = { ...EMPTY_SET_VALUES, weight: 20, weightUnit: 'kg' as const };
    const take = makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
      id: CARD,
      numbersFrom: 'last',
      sets: [
        { id: setId(5), ...values, reps: null, ...sides(10, 8) },
        { id: setId(6), ...values, reps: 12 },
      ],
    });
    const model = workoutOf([{ reps: 5 }]);
    run(model, take);
    expect(reps(model)).toEqual([8, 12]);
    run(model, switchTo('apart'));
    run(model, take);
    expect(reps(model)).toEqual([
      [10, 8],
      [12, 12],
    ]);
  });

  it('a set not done or the undone ones that come back after a switch are as the sides are then', () => {
    const model = workoutOf([{ reps: 10, ...done }, { reps: 10 }, { reps: 9 }]);
    const setBack = undoOf(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(2) }));
    run(model, switchTo('apart'));
    run(model, setBack);
    expect(reps(model)).toEqual([10, [10, 10], [9, 9]]);
    const replace = makeCommand(COMMAND_KIND.ReplaceWorkoutExercise, {
      id: testUuid(280),
      workoutId: TEST_ID.Workout,
      exerciseSlug: DEADLIFT.slug,
      exerciseId: null,
      numbersFrom: null,
      sets: [{ id: testUuid(281), ...EMPTY_SET_VALUES }],
      warmUp: [],
      replacedId: CARD,
    });
    const cardBack = undoOf(model, replace);
    run(model, switchTo('together'));
    run(model, cardBack);
    expect(reps(model)).toEqual([10, 10, 9]);
  });

  it('a set that comes with both kinds of numbers is refused', () => {
    const payloadOf = (values: Partial<SideReps>) => ({
      id: CARD,
      numbersFrom: 'last',
      sets: [{ id: setId(5), ...EMPTY_SET_VALUES, reps: 8, ...values }],
    });
    const isTaken = (values: Partial<SideReps>) =>
      COMMAND_PAYLOADS[COMMAND_KIND.TakeWorkoutNumbers].safeParse(payloadOf(values)).success;
    expect([isTaken({}), isTaken({ repsLeft: 10 }), isTaken({ repsRight: 8 })]).toEqual([
      true,
      false,
      false,
    ]);
  });
});
