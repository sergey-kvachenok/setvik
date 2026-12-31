import { COMMAND_KIND } from '@setvik/shared/commands';
import { chosenOwnStep, chosenStep } from '@setvik/shared/exercise';
import {
  isRestTimer,
  isSetTimer,
  SET_TIMER_MODE,
  type SetTimerMode,
  SIDES,
  TABLE_NAME,
} from '@setvik/shared/model';
import { blocksOf, isDone } from '@setvik/shared/workout';
import {
  besideLastAction,
  DEADLIFT,
  PLANK,
  seededPick,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { countingDb } from '../db/testing/counting-db';
import { type Harness, openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { EXERCISES, runningApp, SLUGS } from './testing/running-app';

describe('the workout in the store', () => {
  /** What has to come up among the random gestures of all the workouts. */
  const seen = {
    locked: 0,
    ended: 0,
    recorded: 0,
    timed: 0,
    switchedOff: 0,
    timerBack: 0,
    ledOn: 0,
    removed: 0,
    replaced: 0,
    broughtBack: 0,
    stayedReplaced: 0,
    taken: 0,
    ordered: 0,
    joined: 0,
    left: 0,
    movedWhole: 0,
    torn: 0,
    sidesTogether: 0,
  };
  /** A workout from its start: random gestures, and after each the store is what the database gives. */
  const playWorkout = (seed: number): void => {
    const h = runningApp();
    const pick = seededPick(seed);
    const any = <T>(of: readonly T[]): T | undefined => of[pick(Math.max(of.length, 1))];
    const stored = () => Object.values(h.store.getState().workoutSets);
    /** The sets of each card stand at 0..n-1, as the database has them. */
    const places = () =>
      Object.values(h.store.getState().workoutSetIds).map((ids) =>
        ids.map((id) => h.store.getState().workoutSets[id]?.position),
      );
    /** The cards of the feed stand at 0..n-1 too; one taken out of it has no place. */
    const cardPlaces = () =>
      (h.store.getState().workoutExerciseIds[TEST_ID.Workout] ?? []).map(
        (id) => h.store.getState().workoutExercises[id]?.position,
      );
    const standing = () => h.store.getState().workoutExerciseIds[TEST_ID.Workout] ?? [];
    /** The exercises in their order, those of a superset together. */
    const blocks = () =>
      blocksOf(standing().flatMap((id) => h.store.getState().workoutExercises[id] ?? []));
    /** The sets that are done, as a gesture that does not delete them leaves them. */
    const done = () =>
      stored()
        .filter(isDone)
        .map(({ id }) => id);
    let undo: ReturnType<typeof h.run>['inverse'] = null;
    for (let step = 0; step < 60; step += 1) {
      const n = 10_000 + step * 10;
      const now = testIsoAt(step * 10);
      const inFeed = stored().filter(({ workoutExerciseId: card }) => standing().includes(card));
      const doneBefore = done();
      /** The gesture takes a done set away: the user asked for it. */
      let mayLoseDone = false;
      const set = any(inFeed);
      const toDo = any(inFeed.filter((one) => !isDone(one)));
      const beside = any(
        inFeed.filter(
          ({ workoutExerciseId: card }) => h.store.getState().workoutSetIds[card]?.length !== 1,
        ),
      );
      const { exercises: own, currentTimer: timer, settings } = h.store.getState();
      const exercises = Object.keys(own);
      const offered = [...exercises, ...SLUGS, PLANK.slug];
      const locked = h.locked();
      // A rest that goes on by itself is rare: without a push it would seldom lead to a set.
      const isInChain = isRestTimer(timer) && timer.goesOn;
      const gesture = isInChain && pick(2) === 0 ? 17 : pick(25);
      if (undo !== null && gesture < 3) {
        const isOfCard = undo.kind === COMMAND_KIND.RestoreWorkoutExercise;
        const result = h.dispatch(undo, { undoable: false });
        // Only a set done in the card that came instead keeps a replaced one from coming back.
        if (!result.ok) {
          expect([isOfCard, result]).toMatchObject([true, { refusal: 'workout_set_done' }]);
          seen.stayedReplaced += 1;
        } else if (isOfCard) seen.broughtBack += 1;
        undo = null;
        if (timer === null && h.store.getState().currentTimer !== null) seen.timerBack += 1;
      } else if (gesture === 0 && exercises.length > 0) {
        undo = h.run(COMMAND_KIND.DeleteExercise, { id: exercises[0] ?? '' }).inverse;
        mayLoseDone = true;
      } else if (gesture < 3 || set === undefined) {
        h.add(n, offered[pick(offered.length)] ?? '', 1 + pick(3));
      } else if (gesture === 20) {
        // One of the menu «⋯».
        const item = pick(3);
        const card = set.workoutExerciseId;
        if (item === 0) {
          undo = h.run(COMMAND_KIND.RemoveWorkoutExercise, { id: card }).inverse;
          seen.removed += 1;
        } else if (item === 1) {
          undo = h.replace(n, card, offered[pick(offered.length)] ?? '', 1 + pick(3));
          seen.replaced += 1;
        } else {
          const before = h.locked();
          h.takeNumbers(n, card, 1 + pick(4));
          if (h.locked() === before) seen.taken += 1;
        }
      } else if (gesture === 21) {
        // The finger takes one of them, or a superset, to another place, or puts it back where it was.
        const before = blocks().map((block) => block.map(({ id }) => id));
        const [held = []] = before.splice(pick(before.length), 1);
        const order = before.toSpliced(pick(before.length + 1), 0, held).flat();
        const { workoutExercises, workoutExerciseIds } = h.store.getState();
        const isSame = order.every((id, at) => id === standing()[at]);
        h.run(COMMAND_KIND.OrderWorkoutExercises, { workoutId: TEST_ID.Workout, order });
        expect(standing()).toEqual(order);
        if (isSame) {
          expect(h.store.getState().workoutExercises).toBe(workoutExercises);
          expect(h.store.getState().workoutExerciseIds).toBe(workoutExerciseIds);
        } else seen.ordered += 1;
        if (!isSame && held.length > 1) seen.movedWhole += 1;
      } else if (gesture === 22 || gesture === 23) {
        const id = set.workoutExerciseId;
        const withId = any(standing()) ?? '';
        const isTogether = blocks().some(
          (block) =>
            block.some((card) => card.id === id) && block.some((card) => card.id === withId),
        );
        if (!isTogether) {
          const { workoutExercises: before } = h.store.getState();
          const joined = () => h.run(COMMAND_KIND.JoinSuperset, { id, withId }).inverse;
          const back = joined();
          // At once its «Отменить» gives what was there.
          if (back !== null) h.dispatch(back, { undoable: false });
          expect(h.store.getState().workoutExercises).toEqual(before);
          undo = joined();
          seen.joined += 1;
        }
      } else if (gesture === 24) {
        const superset = any(blocks().filter((block) => block.length > 1)) ?? [];
        const card = any(superset);
        if (card !== undefined && pick(2) === 0) {
          h.run(COMMAND_KIND.LeaveSuperset, { id: card.id });
          seen.left += 1;
        } else if (card !== undefined) {
          const order = [...standing().filter((id) => id !== card.id), card.id];
          const isLast = card.id === standing().at(-1);
          const result = h.dispatch({
            kind: COMMAND_KIND.OrderWorkoutExercises,
            payload: { workoutId: TEST_ID.Workout, order },
          });
          expect(result.ok).toBe(isLast);
          if (!isLast) seen.torn += 1;
        }
      } else if (gesture < 5 && toDo !== undefined) {
        const { id } = toDo;
        if (toDo.timeSec === null)
          h.runInCard(COMMAND_KIND.CompleteWorkoutSet, { id, doneAt: now });
        else h.runInCard(COMMAND_KIND.StartTimedSet, { id, startedAt: now });
        const after = h.store.getState().workoutSets[toDo.id];
        if (typeof after?.restBeforeSec === 'number') seen.recorded += 1;
      } else if (gesture < 7) {
        const card = set.workoutExerciseId;
        h.runInCard(COMMAND_KIND.AddWorkoutSet, { id: testUuid(n), workoutExerciseId: card });
      } else if (gesture < 9 && beside !== undefined) {
        const isOfTimer = timer !== null && pick(2) === 0;
        const cardOfTimer = h.store.getState().workoutSets[timer?.setId ?? '']?.workoutExerciseId;
        const mayGo = h.store.getState().workoutSetIds[cardOfTimer ?? '']?.length !== 1;
        const id = isOfTimer && mayGo ? timer.setId : beside.id;
        undo = h.runInCard(COMMAND_KIND.DeleteWorkoutSet, { id });
        mayLoseDone = true;
      } else if (gesture === 9) {
        const id = set.workoutExerciseId;
        const sides = step % 2 === 0 ? SIDES.Apart : SIDES.Together;
        const change = pick(2) === 0 ? chosenStep(1) : chosenOwnStep(1 + pick(9));
        const timerMode = pick(2) === 0 ? SET_TIMER_MODE.Planned : SET_TIMER_MODE.UntilStopped;
        if (set.timeSec === null && pick(2) === 0) {
          undo = h.run(COMMAND_KIND.ChangeWorkoutSides, {
            id,
            sides,
            editsId: testUuid(n),
          }).inverse;
          if (undo !== null) seen.sidesTogether += 1;
        } else if (set.timeSec === null) {
          h.runInCard(COMMAND_KIND.ChangeWorkoutWeightStep, { id, change });
        } else h.runInCard(COMMAND_KIND.ChangeWorkoutTimerMode, { id, timerMode, changedAt: now });
      } else if (gesture < 12) {
        const numbers =
          set.timeSec === null ? { weight: 5 * pick(20) } : { timeSec: 5 * (1 + pick(20)) };
        h.runInCard(COMMAND_KIND.EditWorkoutSet, { id: set.id, ...numbers });
      } else if (gesture < 14) {
        // Of a workout there is not, nothing is left of the exercise either.
        const isThere = pick(3) > 0;
        const sets = 1 + pick(3);
        expect(h.create(n, sets, isThere ? TEST_ID.Workout : testUuid(299))).toBe(isThere);
        if (!isThere) expect(Object.keys(h.store.getState().exercises)).toEqual(exercises);
      } else if (gesture === 14) {
        const restTimerEnabled = settings?.restTimerEnabled !== true;
        h.run(COMMAND_KIND.UpdateSettings, { restTimerEnabled });
        if (timer !== null && h.store.getState().currentTimer === null) seen.switchedOff += 1;
      } else if (isRestTimer(timer)) {
        const { setId } = timer;
        const bySec = pick(2) === 0 ? 15 : -15;
        if (gesture === 15) h.run(COMMAND_KIND.MoveRestEnd, { setId, bySec, movedAt: now });
        else if (gesture === 16) h.run(COMMAND_KIND.StopTimerChain, { setId });
        else h.run(COMMAND_KIND.EndRest, { setId, endedAt: now, goesOn: true });
        seen.ended += gesture > 16 ? 1 : 0;
        if (isSetTimer(h.store.getState().currentTimer)) seen.ledOn += 1;
      } else if (timer !== null) {
        const { setId: id } = timer;
        if (gesture === 15) h.run(COMMAND_KIND.DropTimedSet, { id });
        else h.run(COMMAND_KIND.EndTimedSet, { id, endedAt: now });
        const after = h.store.getState().workoutSets[id];
        if (after !== undefined && isDone(after)) seen.timed += 1;
      }
      seen.locked += h.locked() - locked;
      expectProjected(h);
      for (const card of [...places(), cardPlaces()]) expect(card).toEqual([...card.keys()]);
      const [first] = standing().flatMap((id) => h.store.getState().workoutExercises[id] ?? []);
      expect(first?.isWithPrevious ?? false).toBe(false);
      if (!mayLoseDone) expect(done()).toEqual(expect.arrayContaining(doneBefore));
    }
  };

  // Many short workouts, not a few long ones: what a comparison costs grows with the workout.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'point updates give what the full projection does (seed %i)',
    (seed) => {
      for (const run of [1, 2, 3, 4, 5, 6]) playWorkout(seed * 1_000 + run);
    },
  );

  it('and every kind of gesture came up between them', () => {
    expect(Object.entries(seen).filter(([, times]) => times === 0)).toEqual([]);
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
    // Of the workout only the last action, which each of the two is.
    expect(besideLastAction(after.runningWorkout)).toEqual(besideLastAction(before.runningWorkout));
    expect(after.runningWorkout).not.toEqual(before.runningWorkout);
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
        apart: counted(() =>
          h.run(COMMAND_KIND.ChangeWorkoutSides, {
            id: testUuid(1_000),
            sides: SIDES.Apart,
            editsId: testUuid(6_001),
          }),
        ),
        moveRest: counted(() =>
          h.run(COMMAND_KIND.MoveRestEnd, { setId: id, bySec: 15, movedAt: TEST_NOW }),
        ),
        endRest: counted(() =>
          h.run(COMMAND_KIND.EndRest, { setId: id, endedAt: testIsoAt(20), goesOn: true }),
        ),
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

  it('a new order writes the exercises that change places, and reads the same however many there are', () => {
    const statementsWith = (cards: number) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, SQUAT.slug, 3);
      const ids = () => h.store.getState().workoutExerciseIds[TEST_ID.Workout] ?? [];
      const [first = '', second = '', ...rest] = ids();
      db.reset();
      const order = [second, first, ...rest];
      h.run(COMMAND_KIND.OrderWorkoutExercises, { workoutId: TEST_ID.Workout, order });
      expect(ids()).toEqual(order);
      return db.byOp();
    };
    const few = statementsWith(2);
    expect(statementsWith(20)).toEqual(few);
    expect(Object.keys(few).filter((op) => /^(insert|delete)/.test(op))).toEqual([
      `insert ${TABLE_NAME.WorkoutExercises}`,
    ]);
  });

  it('so do «Старт», the end of a set and the switch past the plan', () => {
    const statementsWith = (cards: number, sets: number) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, SQUAT.slug, 3);
      h.add(5_000, PLANK.slug, sets);
      const [first, second] = [testUuid(5_001), testUuid(5_002)];
      const counted = (gesture: () => void) => {
        db.reset();
        gesture();
        return db.byOp();
      };
      const switchTo = (timerMode: SetTimerMode, at: number) =>
        h.run(COMMAND_KIND.ChangeWorkoutTimerMode, {
          id: testUuid(5_000),
          timerMode,
          changedAt: testIsoAt(at),
        });
      const start = (id: string, at: number) =>
        h.run(COMMAND_KIND.StartTimedSet, { id, startedAt: testIsoAt(at) });
      const few = {
        start: counted(() => start(first, 0)),
        end: counted(() => h.run(COMMAND_KIND.EndTimedSet, { id: first, endedAt: testIsoAt(25) })),
        // The rest that runs ends by it: its row becomes the timer of the set.
        startAfterRest: counted(() => start(second, 60)),
        switchBefore: counted(() => switchTo(SET_TIMER_MODE.UntilStopped, 70)),
        switchPast: counted(() => switchTo(SET_TIMER_MODE.Planned, 100)),
        leadOn: counted(() =>
          h.run(COMMAND_KIND.EndRest, { setId: second, endedAt: testIsoAt(400), goesOn: true }),
        ),
      };
      const done = [first, second].map((id) => h.store.getState().workoutSets[id]?.timeSec);
      expect(done).toEqual([20, 35]);
      return few;
    };
    const few = statementsWith(1, 3);
    expect(statementsWith(20, 50)).toEqual(few);
    const { CurrentTimer, EndedRest, WorkoutExercises, WorkoutSets } = TABLE_NAME;
    const written = (of: Record<string, number>) =>
      Object.fromEntries(Object.entries(of).filter(([op]) => /^(insert|delete)/.test(op)));
    expect(written(few.start)).toEqual({ [`insert ${CurrentTimer}`]: 1 });
    expect(written(few.end)).toEqual({
      [`insert ${WorkoutSets}`]: 1,
      [`insert ${CurrentTimer}`]: 1,
    });
    expect(written(few.startAfterRest)).toEqual({
      [`insert ${EndedRest}`]: 1,
      [`insert ${CurrentTimer}`]: 1,
    });
    expect(written(few.switchBefore)).toEqual({ [`insert ${WorkoutExercises}`]: 1 });
    expect(written(few.leadOn)).toEqual({
      [`insert ${EndedRest}`]: 1,
      [`insert ${CurrentTimer}`]: 1,
    });
    expect(written(few.switchPast)).toEqual({
      [`insert ${WorkoutExercises}`]: 1,
      [`insert ${WorkoutSets}`]: 1,
      [`insert ${CurrentTimer}`]: 1,
      [`delete ${EndedRest}`]: 1,
    });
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
    expect(db.statements()).toBeLessThanOrEqual(32);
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
      expect(db.statements()).toBeLessThanOrEqual(14);
      expectProjected(h);

      if (inverse === null) throw new Error('the delete has no «Отменить»');
      db.reset();
      expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
      expect(db.statements()).toBeLessThanOrEqual(11);
      expectProjected(h);
      expect(h.store.getState().workoutSetIds[testUuid(5_000)]).toEqual(before);
    },
  );

  it.each([
    [1, 2],
    [20, 50],
  ])(
    'an exercise taken out, replaced or given other numbers is under a ceiling (%i cards, %i sets)',
    (cards, sets) => {
      const db = countingDb(openSettingsDb());
      const h = runningApp(db);
      h.add(5_000, SQUAT.slug, sets);
      for (let card = 0; card < cards; card += 1) h.add(1_000 + card * 10, DEADLIFT.slug, 3);
      h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(5_002), doneAt: TEST_NOW });
      const counted = (gesture: () => ReturnType<typeof h.run>['inverse']) => {
        db.reset();
        const inverse = gesture();
        const statements = db.statements();
        expectProjected(h);
        return { inverse, statements };
      };
      const undo = ({ inverse }: ReturnType<typeof counted>) => {
        if (inverse === null) throw new Error('the gesture has no «Отменить»');
        const { statements } = counted(() => {
          expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
          return null;
        });
        return statements;
      };
      const id = testUuid(5_000);
      const shown = () => besideLastAction(h.store.getState());
      const before = shown();
      const remove = counted(() => h.run(COMMAND_KIND.RemoveWorkoutExercise, { id }).inverse);
      expect(h.store.getState().workoutExerciseIds[TEST_ID.Workout]).toHaveLength(cards);
      const removeBack = undo(remove);
      expect(shown()).toEqual(before);
      const replace = counted(() => h.replace(7_000, id, DEADLIFT.slug, sets));
      const replaceBack = undo(replace);
      expect(shown()).toEqual(before);
      const take = counted(() => h.takeNumbers(8_000, id, sets));
      expect(remove.statements).toBeLessThanOrEqual(26);
      expect(removeBack).toBeLessThanOrEqual(27);
      expect(replace.statements).toBeLessThanOrEqual(27);
      expect(replaceBack).toBeLessThanOrEqual(31);
      expect(take.statements).toBeLessThanOrEqual(15);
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
