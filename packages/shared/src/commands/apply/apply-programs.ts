import { TABLE_NAME } from '../../model/row-change-tables';
import { activeProgramOf, activeWithout } from '../../program/programs';
import { restoreProgramPayloadOf } from '../payloads/programs';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { knownProgram, programsInOrder, programsListed } from './known-programs';
import { placeOfReturn, withRowsBack } from './place-changes';
import { programAdded, programRemoved } from './program-changes';
import { programExercisesBack } from './program-exercises';
import { applied, insertRow, refuse, upsertRow } from './row-change-builders';

// The list of the programs (requirements 6.1; decisions/commands.md, "One program is active and each has a
// next workout").

/**
 * «Новая программа»: the last of the list, active at once, with one empty workout, which is its next one. It
 * destroys nothing, so it has no inverse.
 */
export const applyCreateProgram: Applier<typeof COMMAND_KIND.CreateProgram> = (model, command) => {
  const { workout, ...program } = command.payload;
  const added = programAdded(programsInOrder(model), program, [workout]);
  return added.ok ? applied(added.changes) : added;
};

/** «Переименовать». The requirements give it no «Отменить», so it has no inverse. */
export const applyRenameProgram: Applier<typeof COMMAND_KIND.RenameProgram> = (model, command) => {
  const { id, name } = command.payload;
  const found = knownProgram(model, id);
  if (!found.ok) return found;
  return applied([upsertRow(TABLE_NAME.Programs, { ...found.program, name })]);
};

/** «Сделать активной»; its «Отменить» makes the one that was active so again. */
export const applyActivateProgram: Applier<typeof COMMAND_KIND.ActivateProgram> = (
  model,
  command,
) => {
  const { id } = command.payload;
  const found = knownProgram(model, id);
  if (!found.ok) return found;
  const active = activeProgramOf(found.programs);
  if (active === null || active.id === id) return refuse(REFUSAL_REASON.ProgramActive);
  return applied(programsListed(found.programs, id), {
    kind: COMMAND_KIND.ActivateProgram,
    payload: { id: active.id },
  });
};

/** «Удалить программу»: with its workouts and their exercises. The only one stays, so that one is always active. */
export const applyDeleteProgram: Applier<typeof COMMAND_KIND.DeleteProgram> = (model, command) => {
  const { id } = command.payload;
  const found = knownProgram(model, id);
  if (!found.ok) return found;
  const active = activeWithout(found.programs, id);
  if (active === null) return refuse(REFUSAL_REASON.ProgramOnly);
  const { workouts, exercises, changes } = programRemoved(model, found.programs, id, active.id);
  return applied(changes, {
    kind: COMMAND_KIND.RestoreProgram,
    payload: restoreProgramPayloadOf(found.program, workouts, exercises),
  });
};

/**
 * The «Отменить» of the delete: its rows as they were, at its place, or the last when the list is shorter by then,
 * and active again if it was.
 */
export const applyRestoreProgram: Applier<typeof COMMAND_KIND.RestoreProgram> = (
  model,
  command,
) => {
  const { workouts, exercises, ...stored } = command.payload;
  const programs = programsInOrder(model);
  const program = { ...stored, position: placeOfReturn(stored, programs) };
  if (programs.some(({ id }) => id === program.id)) return refuse(REFUSAL_REASON.ProgramExists);
  const active = program.isActive ? program : activeProgramOf(programs);
  return applied([
    ...programsListed(withRowsBack(programs, [program]), active?.id ?? null),
    insertRow(TABLE_NAME.Programs, program),
    ...workouts.map((row) =>
      insertRow(TABLE_NAME.ProgramWorkouts, { ...row, programId: program.id }),
    ),
    ...programExercisesBack(model, exercises),
  ]);
};
