import { COMMAND_KIND } from '@tally/shared/commands';
import { chosenOwnStep, chosenStep } from '@tally/shared/exercise';
import { TABLE_NAME } from '@tally/shared/model';
import { isDone } from '@tally/shared/workout';
import {
  DEADLIFT,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@tally/shared/testing';
import { describe, expect, it } from 'vitest';

import { countingDb } from '../db/testing/counting-db';
import { type Harness, openSettingsDb } from './testing/harness';
import { expectProjected, seededPick } from './testing/projected';
import { EXERCISES, runningApp, SLUGS } from './testing/running-app';

describe('the workout in the store', () => {
  it.each([1, 2, 3])('point updates give what the full projection does (seed %i)', (seed) => {
    const h = runningApp();
    const pick = seededPick(seed);
    const any = <T>(of: readonly T[]): T | undefined => of[pick(Math.max(of.length, 1))];
    const stored = () => Object.values(h.store.getState().workoutSets);
    /** The sets of each card stand at 0..n-1, as the database has them. */
    const places = () =>
      Object.values(h.store.getState().workoutSetIds).map((ids) =>
        ids.map((id) => h.store.getState().workoutSets[id]?.position),
      );
    const seen = { locked: 0, ended: 0, recorded: 0, switchedOff: 0, restBack: 0 };
    let undo: ReturnType<typeof h.run>['inverse'] = null;
    for (let step = 0; step < 320; step += 1) {
      const n = 10_000 + step * 10;
      const set = any(stored());
      const toDo = any(stored().filter((one) => !isDone(one)));
      const beside = any(
        stored().filter(
          ({ workoutExerciseId: card }) => h.store.getState().workoutSetIds[card]?.length !== 1,
        ),
      );
      const { exercises: own, currentTimer: rest, settings } = h.store.getState();
      const exercises = Object.keys(own);
      const locked = h.locked();
      const gesture = pick(18);
      if (undo !== null && gesture < 3) {
        expect(h.dispatch(undo, { undoable: false }).ok).toBe(true);
        undo = null;
        if (rest === null && h.store.getState().currentTimer !== null) seen.restBack += 1;
      } else if (gesture === 0 && exercises.length > 0) {
        undo = h.run(COMMAND_KIND.DeleteExercise, { id: exercises[0] ?? '' }).inverse;
      } else if (gesture < 3 || set === undefined) {
        const offered = [...exercises, ...SLUGS];
        h.add(n, offered[pick(offered.length)] ?? '', 1 + pick(3));
      } else if (gesture < 5 && toDo !== undefined) {
        h.runInCard(COMMAND_KIND.CompleteWorkoutSet, { id: toDo.id, doneAt: testIsoAt(step) });
        const after = h.store.getState().workoutSets[toDo.id];
        if (typeof after?.restBeforeSec === 'number') seen.recorded += 1;
      } else if (gesture < 7) {
        const card = set.workoutExerciseId;
        h.runInCard(COMMAND_KIND.AddWorkoutSet, { id: testUuid(n), workoutExerciseId: card });
      } else if (gesture < 9 && beside !== undefined) {
        const isWithRest = rest !== null && pick(2) === 0;
        const cardOfRest = h.store.getState().workoutSets[rest?.setId ?? '']?.workoutExerciseId;
        const mayGo = h.store.getState().workoutSetIds[cardOfRest ?? '']?.length !== 1;
        const id = isWithRest && mayGo ? rest.setId : beside.id;
        undo = h.runInCard(COMMAND_KIND.DeleteWorkoutSet, { id });
      } else if (gesture === 9) {
        const change = pick(2) === 0 ? chosenStep(1) : chosenOwnStep(1 + pick(9));
        h.runInCard(COMMAND_KIND.ChangeWorkoutWeightStep, { id: set.workoutExerciseId, change });
      } else if (gesture < 12) {
        h.runInCard(COMMAND_KIND.EditWorkoutSet, { id: set.id, weight: 5 * pick(20) });
      } else if (gesture < 14) {
        // Of a workout there is not, nothing is left of the exercise either.
        const isThere = pick(3) > 0;
        const sets = 1 + pick(3);
        expect(h.create(n, sets, isThere ? TEST_ID.Workout : testUuid(299))).toBe(isThere);
        if (!isThere) expect(Object.keys(h.store.getState().exercises)).toEqual(exercises);
      } else if (gesture === 14) {
        const restTimerEnabled = settings?.restTimerEnabled !== true;
        h.run(COMMAND_KIND.UpdateSettings, { restTimerEnabled });
        if (rest !== null && h.store.getState().currentTimer === null) seen.switchedOff += 1;
      } else if (rest !== null) {
        const { setId } = rest;
        if (gesture === 15) h.run(COMMAND_KIND.MoveRestEnd, { setId, bySec: 15 });
        else h.run(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(step) });
        seen.ended += gesture === 15 ? 0 : 1;
      }
      seen.locked += h.locked() - locked;
      expectProjected(h);
      for (const card of places()) expect(card).toEqual([...card.keys()]);
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
  });

  it('a set changed or done leaves the objects of the other cards and sets', () => {
    const h = runningApp();
    h.add(300, EXERCISES[0], 2);
    h.add(310, SQUAT.slug, 2);
    const before = h.store.getState();
    h.run(COMMAND_KIND.EditWorkoutSet, { id: testUuid(301), weight: 70 });
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(301), doneAt: TEST_NOW });
    const after = h.store.getState();
    expect(after.workoutSets[testUuid(301)]).toMatchObject({ weight: 70, doneAt: TEST_NOW });
    for (const n of [302, 311, 312]) {
      expect(after.workoutSets[testUuid(n)]).toBe(before.workoutSets[testUuid(n)]);
    }
    expect(after.runningWorkout).toBe(before.runningWorkout);
    expect(after.workoutExercises).toBe(before.workoutExercises);
    for (const card of [300, 310]) {
      expect(after.workoutSetIds[testUuid(card)]).toBe(before.workoutSetIds[testUuid(card)]);
    }
    expect(after.exercises).toBe(before.exercises);
  });

  it('every gesture runs the same few statements, however many the cards', () => {
    const statementsWith = (cards: number) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, SQUAT.slug, 3);
      const counted = (gesture: () => void) => {
        db.reset();
        gesture();
        return db.byOp();
      };
      const id = testUuid(1_001);
      return {
        add: counted(() => {
          h.add(5_000, DEADLIFT.slug, 3);
        }),
        edit: counted(() => h.run(COMMAND_KIND.EditWorkoutSet, { id, weight: 70 })),
        complete: counted(() => h.run(COMMAND_KIND.CompleteWorkoutSet, { id, doneAt: TEST_NOW })),
        correct: counted(() => h.run(COMMAND_KIND.EditWorkoutSet, { id, reps: 4 })),
        addSet: counted(() =>
          h.run(COMMAND_KIND.AddWorkoutSet, {
            id: testUuid(6_000),
            workoutExerciseId: testUuid(1_000),
          }),
        ),
        step: counted(() =>
          h.run(COMMAND_KIND.ChangeWorkoutWeightStep, {
            id: testUuid(1_000),
            change: chosenStep(1),
          }),
        ),
        moveRest: counted(() => h.run(COMMAND_KIND.MoveRestEnd, { setId: id, bySec: 15 })),
        endRest: counted(() => h.run(COMMAND_KIND.EndRest, { setId: id, endedAt: testIsoAt(20) })),
        next: counted(() =>
          h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(1_002), doneAt: testIsoAt(30) }),
        ),
      };
    };
    const few = statementsWith(1);
    expect(statementsWith(20)).toEqual(few);
    const { CurrentTimer, EndedRest, WorkoutExercises, WorkoutSets } = TABLE_NAME;
    expect(few).toMatchObject({
      add: { [`insert ${WorkoutExercises}`]: 1, [`insert ${WorkoutSets}`]: 1 },
      edit: { [`insert ${WorkoutSets}`]: 1 },
      complete: { [`insert ${WorkoutSets}`]: 1, [`insert ${CurrentTimer}`]: 1 },
      correct: { [`insert ${WorkoutSets}`]: 1 },
      addSet: { [`insert ${WorkoutSets}`]: 1 },
      step: { [`insert ${WorkoutExercises}`]: 1 },
      moveRest: { [`insert ${CurrentTimer}`]: 1 },
      endRest: { [`delete ${CurrentTimer}`]: 1, [`insert ${EndedRest}`]: 1 },
      next: { [`insert ${WorkoutSets}`]: 1, [`insert ${CurrentTimer}`]: 1 },
    });
    expect(few.moveRest).not.toHaveProperty(`select ${WorkoutSets}`);
    expect(few.addSet).not.toHaveProperty(`insert ${WorkoutExercises}`);
    expect(few.edit).not.toHaveProperty(`insert ${WorkoutExercises}`);
  });

  it.each([
    [1, 1],
    [20, 20],
  ])(
    'the statements of a «Готово» that fills the others, a delete and its «Отменить» are under a ceiling (%i cards, %i sets)',
    (cards, sets) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      const cardsShown = () => Object.keys(h.store.getState().workoutExercises).length;
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, EXERCISES[0], 3);
      h.add(5_000, SQUAT.slug, sets);
      for (let at = 0; at < sets; at += 1) {
        h.run(COMMAND_KIND.EditWorkoutSet, { id: testUuid(5_001 + at), weight: null });
      }

      h.run(COMMAND_KIND.EditWorkoutSet, { id: testUuid(5_001), weight: 70 });

      db.reset();
      h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(5_001), doneAt: TEST_NOW });
      expect(db.statements()).toBeLessThanOrEqual(20);
      const filled = Object.values(h.store.getState().workoutSets).filter((s) => s.weight === 70);
      expect(filled).toHaveLength(sets);
      expectProjected(h);

      db.reset();
      const { inverse } = h.run(COMMAND_KIND.DeleteExercise, { id: EXERCISES[0] });
      expect(db.statements()).toBeLessThanOrEqual(29);
      expect(cardsShown()).toBe(1);

      if (inverse === null) throw new Error('the delete has no «Отменить»');
      db.reset();
      expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
      expect(db.statements()).toBeLessThanOrEqual(23);
      expect(cardsShown()).toBe(cards + 1);
    },
  );

  it.each([
    [1, 1],
    [20, 50],
  ])('an exercise created and added is under a ceiling (%i cards, %i sets)', (cards, sets) => {
    const db = countingDb(openSettingsDb());
    const h = runningApp(db);
    for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, SQUAT.slug, 3);
    let notified = 0;
    h.store.subscribe(() => {
      notified += 1;
    });
    db.reset();
    expect(h.create(5_000, sets)).toBe(true);
    expect(db.statements()).toBeLessThanOrEqual(30);
    expect(notified).toBe(1);
    expect(h.store.getState().workoutSetIds[testUuid(5_000)]).toHaveLength(sets);
    expectProjected(h);
  });

  it.each([
    [1, 2],
    [20, 50],
  ])(
    'a set deleted from the front and its «Отменить» are under a ceiling (%i cards, %i sets)',
    (cards, sets) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, DEADLIFT.slug, 3);
      h.add(5_000, SQUAT.slug, sets);
      const before = h.store.getState().workoutSetIds[testUuid(5_000)];

      db.reset();
      const { inverse } = h.run(COMMAND_KIND.DeleteWorkoutSet, { id: testUuid(5_001) });
      expect(db.statements()).toBeLessThanOrEqual(12);
      expectProjected(h);

      if (inverse === null) throw new Error('the delete has no «Отменить»');
      db.reset();
      expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
      expect(db.statements()).toBeLessThanOrEqual(10);
      expectProjected(h);
      expect(h.store.getState().workoutSetIds[testUuid(5_000)]).toEqual(before);
    },
  );

  it('refuses a second running workout, and keeps the first', () => {
    const h: Harness = runningApp();
    const payload = { id: testUuid(299), startedAt: TEST_NOW, localDay: TEST_DAY };
    expect(h.dispatch({ kind: COMMAND_KIND.StartWorkout, payload })).toMatchObject({
      ok: false,
      refusal: 'active_workout_exists',
    });
    expect(h.store.getState().runningWorkout?.id).toBe(TEST_ID.Workout);
  });
});
