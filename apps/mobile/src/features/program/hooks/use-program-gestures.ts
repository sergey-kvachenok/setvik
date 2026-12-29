import { COMMAND_KIND } from '@tally/shared/commands';
import { programNumberMessage, programWorkoutNumberMessage } from '@tally/shared/i18n';
import { isBlank } from '@tally/shared/model';
import { newNumberedName } from '@tally/shared/program';

import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { newUuid } from '@/lib/store/new-uuid';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { readPrograms, selectWorkoutIds } from '../lib/read-programs';

/** What is done to the programs and to the list of the workouts of one (requirements 6.1); a refusal is said. */
export const useProgramGestures = () => {
  const gesture = useGesture();
  const format = useFormatMessage();
  const newWorkoutName = (names: readonly string[]): string =>
    newNumberedName(names, (number) => format(programWorkoutNumberMessage(number)));
  /** One more program with an empty workout, active at once; its id, or null when it could not be stored. */
  const create = (): string | null => {
    const id = newUuid();
    const names = readAppState(readPrograms).map(({ name }) => name);
    const name = newNumberedName(names, (number) => format(programNumberMessage(number)));
    const workout = { id: newUuid(), name: newWorkoutName([]) };
    const input = { kind: COMMAND_KIND.CreateProgram, payload: { id, name, workout } };
    return gesture(input, { undoable: false }) ? id : null;
  };
  /** An empty name is not stored: the one before stays. */
  const rename = (id: string, name: string): boolean => {
    if (isBlank(name) || name === readAppState(({ programs }) => programs[id]?.name)) return true;
    return gesture(
      { kind: COMMAND_KIND.RenameProgram, payload: { id, name } },
      { undoable: false },
    );
  };
  const activate = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.ActivateProgram, payload: { id } });
  const remove = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.DeleteProgram, payload: { id } });
  /** One more empty workout, the last of the circle. */
  const addWorkout = (programId: string): boolean => {
    const names = readAppState((state) =>
      selectWorkoutIds(state, programId).flatMap((id) => state.programWorkouts[id]?.name ?? []),
    );
    const payload = { id: newUuid(), programId, name: newWorkoutName(names) };
    return gesture({ kind: COMMAND_KIND.AddProgramWorkout, payload }, { undoable: false });
  };
  return { create, rename, activate, remove, addWorkout };
};
