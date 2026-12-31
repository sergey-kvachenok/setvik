import { COMMAND_KIND } from '@setvik/shared/commands';
import { programNumberMessage, programWorkoutNumberMessage } from '@setvik/shared/i18n';
import { isBlank, type ReadyProgram } from '@setvik/shared/model';
import { newNumberedName, takenProgramOf } from '@setvik/shared/program';
import { useCallback } from 'react';

import { readLibraryExercise } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { localeOf } from '@/lib/i18n/use-messages';
import { newUuid } from '@/lib/store/new-uuid';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { readAllPrograms, selectWorkoutIds } from '../lib/read-programs';

/** An empty name is not stored: the one before stays. */
const isNameKept = (name: string, stored: { readonly name: string } | undefined): boolean =>
  isBlank(name) || name === stored?.name;

/** What is done to the programs and to the list of the workouts of one (requirements 6.1); a refusal is said. */
export const useProgramGestures = () => {
  const gesture = useGesture();
  const format = useFormatMessage();
  const newWorkoutName = (names: readonly string[]): string =>
    newNumberedName(names, (number) => format(programWorkoutNumberMessage(number)));
  /** One more program with an empty workout, active at once; its id, or null when it could not be stored. */
  const create = (): string | null => {
    const id = newUuid();
    // One of the archive has its name too: it may come back.
    const names = readAppState(readAllPrograms).map(({ name }) => name);
    const name = newNumberedName(names, (number) => format(programNumberMessage(number)));
    const workout = { id: newUuid(), name: newWorkoutName([]) };
    const input = { kind: COMMAND_KIND.CreateProgram, payload: { id, name, workout } };
    return gesture(input, { undoable: false }) ? id : null;
  };
  /** A ready one becomes the user's, active at once, named in the language of the moment. */
  const take = useCallback(
    (program: ReadyProgram): boolean =>
      gesture({
        kind: COMMAND_KIND.TakeReadyProgram,
        payload: ({ newId }) =>
          readAppState((state) =>
            takenProgramOf(
              program,
              localeOf(state),
              (slug) => readLibraryExercise(state, slug),
              newId,
            ),
          ),
      }),
    [gesture],
  );
  const rename = (id: string, name: string): boolean => {
    const stored = readAppState(({ programs }) => programs[id]);
    if (isNameKept(name, stored)) return true;
    return gesture(
      { kind: COMMAND_KIND.RenameProgram, payload: { id, name } },
      { undoable: false },
    );
  };
  const activate = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.ActivateProgram, payload: { id } });
  const archive = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.ArchiveProgram, payload: { id } });
  /** Out of the archive; the active one stays. */
  const bringBack = useCallback(
    (id: string): boolean =>
      gesture({ kind: COMMAND_KIND.UnarchiveProgram, payload: { id, activeId: null } }),
    [gesture],
  );
  const remove = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.DeleteProgram, payload: { id } });
  /** One more empty workout, the last of the circle; its id, or null when it could not be stored. */
  const addWorkout = (programId: string): string | null => {
    const names = readAppState((state) =>
      selectWorkoutIds(state, programId).flatMap((id) => state.programWorkouts[id]?.name ?? []),
    );
    const id = newUuid();
    const payload = { id, programId, name: newWorkoutName(names) };
    return gesture({ kind: COMMAND_KIND.AddProgramWorkout, payload }, { undoable: false })
      ? id
      : null;
  };
  const renameWorkout = (id: string, name: string): boolean => {
    const stored = readAppState(({ programWorkouts }) => programWorkouts[id]);
    if (isNameKept(name, stored)) return true;
    const input = { kind: COMMAND_KIND.RenameProgramWorkout, payload: { id, name } };
    return gesture(input, { undoable: false });
  };
  const makeNext = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.MakeProgramWorkoutNext, payload: { id } });
  const removeWorkout = (id: string): boolean =>
    gesture({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id } });
  return {
    create,
    take,
    rename,
    activate,
    archive,
    bringBack,
    remove,
    addWorkout,
    renameWorkout,
    makeNext,
    removeWorkout,
  };
};
