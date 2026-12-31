import {
  APP_ROUTES,
  type ExerciseFields,
  exerciseKeyOf,
  type ProgramExercise,
  TAB,
} from '@setvik/shared/model';
import { useState } from 'react';

import { LeaveScreen } from '@/components/ui';
import { ExerciseForm, openInProgram, useTimesRestored } from '@/features/exercise';
import { useExerciseFields } from '@/features/library';
import { useBackTo } from '@/lib/navigation/use-back-to';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { newUuid } from '@/lib/store/new-uuid';
import { readSetsOfEach } from '@/lib/store/program-selectors';
import { selectIsRead, selectSettings } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';

import { selectOpenExercise } from '../lib/read-program-workout';

type OpenedProps = {
  readonly row: ProgramExercise;
  readonly library: ExerciseFields;
};

const OpenedExercise = ({ row, library }: OpenedProps) => {
  const [opened] = useState(() => {
    const state = readAppState((now) => now);
    const defaults = selectSettings(state);
    const workout = state.programWorkouts[row.programWorkoutId];
    if (defaults === null || workout === undefined) return null;
    return openInProgram({
      row,
      workoutName: workout.name,
      library,
      sets: readSetsOfEach(state, row.id),
      defaults,
      newId: newUuid,
      returnTo: APP_ROUTES.programWorkout(workout.id),
    });
  });
  return opened === null ? null : <ExerciseForm opened={opened} inArchive={null} />;
};

type GoneProps = {
  /** The workout the exercise was in when the form was opened; null: it was not there then either. */
  readonly programWorkoutId: string | null;
};

const Gone = ({ programWorkoutId }: GoneProps) => {
  const path =
    programWorkoutId === null
      ? APP_ROUTES.tab(TAB.Program)
      : APP_ROUTES.programWorkout(programWorkoutId);
  return <LeaveScreen onLeave={useBackTo(path)} />;
};

/**
 * The form of an exercise as a workout of a program has it (requirements 6.3), one of the archive like any other, as
 * it was when the form was opened. It leaves once the exercise is not in the program any more, or that is in the archive,
 * by an «Отменить» of what put it there or brought the program back. One of a save or a reset in the library, which changes what the form begins with, opens it again.
 */
export const ExerciseInProgram = ({ id }: { readonly id: string }) => {
  useRenderProbe('ExerciseInProgram');
  const isRead = useAppStore(selectIsRead);
  const row = useAppStore((state) => selectOpenExercise(state, id));
  const [programWorkoutId] = useState(row?.programWorkoutId ?? null);
  const key = row === undefined ? '' : (exerciseKeyOf(row) ?? '');
  const library = useExerciseFields(key);
  const timesRestored = useTimesRestored(key);
  if (row === undefined) return isRead ? <Gone programWorkoutId={programWorkoutId} /> : null;
  return library === undefined ? null : (
    <OpenedExercise key={timesRestored} row={row} library={library} />
  );
};
