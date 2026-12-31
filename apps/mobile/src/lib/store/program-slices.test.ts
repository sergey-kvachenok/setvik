import { COMMAND_KIND } from '@setvik/shared/commands';
import { PROGRAM_STATUS, TABLE_NAME } from '@setvik/shared/model';
import { draggedBefore, seededPick, testUuid } from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { countingDb } from '../db/testing/counting-db';
import type { AppState } from './app-state';
import type { DispatchResult } from './dispatch-types';
import { createHarness, type Harness, openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';

const { Programs, ProgramWorkouts } = TABLE_NAME;

const applied = (result: DispatchResult): Extract<DispatchResult, { ok: true }> => {
  if (!result.ok) throw new Error(`not applied: ${JSON.stringify(result)}`);
  return result;
};

/** A program with `count` workouts, the ids of all from `n`. */
const makeProgramIn = ({ dispatch }: Harness, n: number, count: number): string => {
  const [id, first] = [testUuid(n), testUuid(n + 1)];
  const payload = { id, name: `Программа ${String(n)}`, workout: { id: first, name: 'Ноги А' } };
  applied(dispatch({ kind: COMMAND_KIND.CreateProgram, payload }));
  for (let at = 1; at < count; at += 1) {
    const added = { id: testUuid(n + 1 + at), programId: id, name: `Тренировка ${String(at + 1)}` };
    applied(dispatch({ kind: COMMAND_KIND.AddProgramWorkout, payload: added }));
  }
  return id;
};

/** What the tables alone do not hold (decisions/commands.md, "One program is active and each has a next workout"). */
const expectWhole = ({ programs, programWorkouts, programWorkoutIds }: AppState): void => {
  const all = Object.values(programs);
  const placesOf = (rows: readonly { readonly position: number }[]) =>
    rows.map(({ position }) => position).sort((a, b) => a - b);
  expect(all.filter(({ status }) => status === PROGRAM_STATUS.Active)).toHaveLength(
    all.length === 0 ? 0 : 1,
  );
  expect(placesOf(all)).toEqual(all.map((_, place) => place));
  for (const { id } of all) {
    const workouts = (programWorkoutIds[id] ?? []).flatMap((one) => programWorkouts[one] ?? []);
    expect(workouts.filter(({ isNext }) => isNext)).toHaveLength(1);
    expect(workouts.map(({ position }) => position)).toEqual(workouts.map((_, place) => place));
  }
  expect(Object.keys(programWorkoutIds).sort()).toEqual(Object.keys(programs).sort());
};

describe('the programs in the store', () => {
  // The approved comparison of the point updates with the full projection (decisions/
  // deliberate-twins.md, "Store projection"), over gestures a fixed seed picks.
  it.each([1, 2, 3, 4])(
    'point updates give what the full projection does, one is active and each has a next one (seed %i)',
    (seed) => {
      const h = createHarness();
      const pick = seededPick(seed);
      for (let step = 0; step < 60; step += 1) {
        const { programs, programWorkoutIds } = h.store.getState();
        const ids = Object.keys(programs);
        const id = ids[pick(Math.max(ids.length, 1))];
        const isArchived = id !== undefined && programs[id]?.status === PROGRAM_STATUS.Archived;
        const visible = Object.values(programs).filter(
          ({ status }) => status !== PROGRAM_STATUS.Archived,
        ).length;
        const gesture = pick(8);
        if (id === undefined || (gesture === 0 && ids.length < 5)) {
          makeProgramIn(h, 2000 + step * 20, 1 + pick(4));
        } else if (gesture === 1 && !isArchived && visible > 1) {
          const before = h.store.getState();
          const { inverse } = applied(
            h.dispatch({ kind: COMMAND_KIND.DeleteProgram, payload: { id } }),
          );
          expect(h.store.getState().programs).not.toHaveProperty(id);
          expectProjected(h);
          expectWhole(h.store.getState());
          if (pick(2) === 0 && inverse !== null) {
            applied(h.dispatch(inverse, { undoable: false }));
            expect(h.store.getState()).toEqual(before);
          }
        } else if (gesture === 2 && programs[id]?.status === PROGRAM_STATUS.Idle) {
          applied(h.dispatch({ kind: COMMAND_KIND.ActivateProgram, payload: { id } }));
        } else if (gesture >= 6) {
          if (isArchived || visible > 1) {
            const before = h.store.getState();
            const { inverse } = applied(
              h.dispatch(
                isArchived
                  ? { kind: COMMAND_KIND.UnarchiveProgram, payload: { id, activeId: null } }
                  : { kind: COMMAND_KIND.ArchiveProgram, payload: { id } },
              ),
            );
            expectProjected(h);
            expectWhole(h.store.getState());
            if (pick(2) === 0 && inverse !== null) {
              applied(h.dispatch(inverse, { undoable: false }));
              expect(h.store.getState()).toEqual(before);
            }
          }
        } else if (isArchived) {
          // It is only brought back.
          const payload = { id, name: 'Имя' };
          expect(h.dispatch({ kind: COMMAND_KIND.RenameProgram, payload }).ok).toBe(false);
        } else if (gesture === 3) {
          const payload = { id: testUuid(9000 + step), programId: id, name: 'Тренировка' };
          applied(h.dispatch({ kind: COMMAND_KIND.AddProgramWorkout, payload }));
        } else if (gesture === 4) {
          const payload = { id, name: `Имя ${String(pick(5))}` };
          applied(h.dispatch({ kind: COMMAND_KIND.RenameProgram, payload }));
        } else {
          const workouts = programWorkoutIds[id] ?? [];
          const order = draggedBefore(workouts, workouts[pick(workouts.length)] ?? '', null);
          const payload = { programId: id, order: [...order] };
          applied(h.dispatch({ kind: COMMAND_KIND.OrderProgramWorkouts, payload }));
        }
        expectProjected(h);
        expectWhole(h.store.getState());
      }
    },
  );

  it('a delete, its «Отменить» and an order run the same few statements, however many the rows', () => {
    const db = countingDb(openSettingsDb());
    const h = createHarness(db);
    const statementsOf = (n: number, count: number) => {
      const id = makeProgramIn(h, n, count);
      const run = (input: Parameters<typeof h.dispatch>[0]) => {
        db.reset();
        const { inverse } = applied(h.dispatch(input, { undoable: false }));
        return { ops: db.byOp(), inverse };
      };
      const order = [...(h.store.getState().programWorkoutIds[id] ?? [])].reverse();
      const payload = { programId: id, order };
      const ordering = run({ kind: COMMAND_KIND.OrderProgramWorkouts, payload }).ops;
      const deleting = run({ kind: COMMAND_KIND.DeleteProgram, payload: { id } });
      if (deleting.inverse === null) throw new Error('no «Отменить»');
      return [ordering, deleting.ops, run(deleting.inverse).ops];
    };
    makeProgramIn(h, 2900, 1);
    // The first gesture on a table also reads its columns.
    statementsOf(3000, 2);
    const few = statementsOf(3100, 2);
    for (let n = 0; n < 10; n += 1) makeProgramIn(h, 3200 + n * 10, 1);
    expect(statementsOf(4000, 40)).toEqual(few);
    expect(few).toMatchObject([
      { [`insert ${ProgramWorkouts}`]: 1 },
      { [`delete ${ProgramWorkouts}`]: 1, [`delete ${Programs}`]: 1, [`insert ${Programs}`]: 1 },
      { [`insert ${ProgramWorkouts}`]: 1, [`insert ${Programs}`]: 1 },
    ]);
    expect(few[0]).not.toHaveProperty(`insert ${Programs}`);
  });
});
