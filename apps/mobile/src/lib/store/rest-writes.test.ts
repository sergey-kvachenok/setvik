import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';
import { SQUAT, TEST_NOW, testIsoAt, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { failingDb } from '../db/testing/failing-db';
import { snapshotLocalDb } from '../db/testing/snapshot';
import { openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { runningApp } from './testing/running-app';

// The rest and the set it belongs to are written together or not at all (requirements 5.3).

const { WorkoutSets, CurrentTimer, EndedRest } = TABLE_NAME;
const [FIRST, SECOND, THIRD] = [testUuid(301), testUuid(302), testUuid(303)];
const complete = (id: string, at: number) =>
  ({ kind: COMMAND_KIND.CompleteWorkoutSet, payload: { id, doneAt: testIsoAt(at) } }) as const;

it('a failure in the middle of a gesture leaves neither the set nor the rest', () => {
  const db = failingDb(openSettingsDb());
  const h = runningApp(db);
  /** The gesture is tried with every one of its writes failing; then it works. */
  const tryAll = (gesture: Parameters<typeof h.dispatch>[0], writes: readonly string[]) => {
    const [stored, shown] = [snapshotLocalDb(db), h.store.getState()];
    for (const write of [...writes, 'RELEASE']) {
      db.failOnce(write);
      expect(h.dispatch(gesture, { undoable: false })).toMatchObject({ ok: false });
      expect(snapshotLocalDb(db)).toEqual(stored);
      expect(h.store.getState()).toBe(shown);
    }
    const result = h.dispatch(gesture, { undoable: false });
    expect(result.ok).toBe(true);
    expectProjected(h);
    return result.ok ? result.inverse : null;
  };
  const both = [`INTO ${WorkoutSets}`, `INTO ${CurrentTimer}`];
  h.add(300, SQUAT.slug, 3);

  tryAll(complete(FIRST, 0), both);
  expect(h.store.getState().currentTimer).toMatchObject({ setId: FIRST });
  const removed = [`DELETE FROM ${CurrentTimer}`, `DELETE FROM ${WorkoutSets}`, both[0] ?? ''];
  const undo = tryAll({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: FIRST } }, removed);
  if (undo === null) throw new Error('no «Отменить»');
  tryAll(undo, both);
  tryAll(complete(SECOND, 40), both);
  tryAll(
    {
      kind: COMMAND_KIND.EndRest,
      payload: { setId: SECOND, endedAt: testIsoAt(70), goesOn: true },
    },
    [`DELETE FROM ${CurrentTimer}`, `INTO ${EndedRest}`],
  );
  expect(h.store.getState().workoutSets[SECOND]).toMatchObject({ restBeforeSec: 40 });
  // The last one: the rest before it is recorded, and none begins.
  tryAll(complete(THIRD, 90), [both[0] ?? '', `DELETE FROM ${EndedRest}`]);
  expect(h.store.getState()).toMatchObject({
    currentTimer: null,
    workoutSets: { [THIRD]: { restBeforeSec: 30, isRestApproximate: false } },
  });
});

/** What a button of the rest writes, with the last action of the workout. */
const WRITTEN: ReadonlySet<string> = new Set(['currentTimer', 'endedRest', 'runningWorkout']);

it('a button of the rest leaves the objects of the sets and the cards', () => {
  const h = runningApp();
  h.add(300, SQUAT.slug, 2);
  h.run(COMMAND_KIND.CompleteWorkoutSet, { id: FIRST, doneAt: TEST_NOW });
  const before = h.store.getState();
  h.run(COMMAND_KIND.MoveRestEnd, { setId: FIRST, bySec: 15, movedAt: TEST_NOW });
  expect(h.store.getState().currentTimer).toMatchObject({ restEndsAt: testIsoAt(105) });
  h.run(COMMAND_KIND.EndRest, { setId: FIRST, endedAt: testIsoAt(5), goesOn: true });
  const after = h.store.getState();
  expect(after).toMatchObject({ currentTimer: null, endedRest: { setId: FIRST } });
  for (const slice of Object.keys(before) as (keyof typeof before)[]) {
    if (!WRITTEN.has(slice)) expect(after[slice]).toBe(before[slice]);
  }
});
