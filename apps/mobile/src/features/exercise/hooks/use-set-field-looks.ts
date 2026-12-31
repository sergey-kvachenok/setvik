import {
  type CardRecording,
  type Recording,
  resolveSettings,
  type SettingDefaults,
  type ShownIn,
} from '@setvik/shared/exercise';
import type { ExerciseSettings } from '@setvik/shared/model';
import { useMemo } from 'react';

import {
  type PlannedFieldLook,
  plannedFieldLooks,
  type SetFieldLook,
  setFieldLooks,
} from '../lib/set-fields';

/** The numbers of the sets of a card in its units; the same list until what they show or their units change. */
export const useSetLooks = (
  { type, recordsDistance, recordsTime, recordsReps, sides }: CardRecording,
  { weightUnit, weightStep, distanceUnit }: ShownIn,
): readonly SetFieldLook[] =>
  useMemo(
    () =>
      setFieldLooks(
        { type, recordsDistance, recordsTime, recordsReps, sides },
        { weightUnit, weightStep, distanceUnit },
      ),
    [type, recordsDistance, recordsTime, recordsReps, sides, weightUnit, weightStep, distanceUnit],
  );

/** The numbers of the exercise's sets in the library or in a program; the same list as long. */
export const usePlannedLooks = (
  exercise: ExerciseSettings & Recording,
  defaults: SettingDefaults,
): readonly PlannedFieldLook[] => {
  const { type, recordsDistance, recordsTime, recordsReps } = exercise;
  const { weightUnit, weightStep, distanceUnit } = resolveSettings(exercise, defaults);
  return useMemo(
    () =>
      plannedFieldLooks(
        { type, recordsDistance, recordsTime, recordsReps },
        { weightUnit, weightStep, distanceUnit },
      ),
    [type, recordsDistance, recordsTime, recordsReps, weightUnit, weightStep, distanceUnit],
  );
};
