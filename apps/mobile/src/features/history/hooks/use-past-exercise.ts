import { hasDistance, hasWeight, resolveSettings } from '@setvik/shared/exercise';
import {
  DISTANCE_UNIT_LABEL,
  listed,
  type MessageKey,
  MESSAGE_KEY,
  notDoneMessage,
  WEIGHT_UNIT_LABEL,
} from '@setvik/shared/i18n';
import {
  type ExerciseFields,
  exerciseKeyOf,
  type UserSettings,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import { isDone, unitsOfCard, workingSetsOf } from '@setvik/shared/workout';

import { useSetInLine, useSetLooks, useSetsSaid } from '@/features/exercise';
import { useExerciseName } from '@/features/exercise-list';
import { useExerciseFields } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { selectSettings } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';

/**
 * What tells the numbers of a past exercise from those it has now: another type (requirements 3.2 «Тип в истории»), and a unit
 * that is not its unit any more («Единицы»), of what it recorded then.
 */
const changesSince = (
  card: WorkoutExercise,
  now: ExerciseFields,
  settings: UserSettings,
): readonly MessageKey[] => {
  const { weightUnit, distanceUnit } = resolveSettings(now, settings);
  return [
    ...(card.type === now.type ? [] : [MESSAGE_KEY.HistoryTypeBefore]),
    ...(hasWeight(card) && card.weightUnit !== weightUnit
      ? [WEIGHT_UNIT_LABEL[card.weightUnit]]
      : []),
    ...(hasDistance(card) && card.distanceUnit !== distanceUnit
      ? [DISTANCE_UNIT_LABEL[card.distanceUnit]]
      : []),
  ];
};

/**
 * An exercise of a past workout in words: its name now, and its done sets as they were recorded, the warm-ups first:
 * «Р 50×10 · 100×5 · 100×5 · lb · не сделано: 3»; `said`: the same for TalkBack.
 */
export const usePastExercise = (card: WorkoutExercise, sets: readonly WorkoutSet[]) => {
  const t = useMessages();
  const format = useFormatMessage();
  const now = useExerciseFields(exerciseKeyOf(card) ?? '');
  const settings = useAppStore(selectSettings);
  const looks = useSetLooks(card, unitsOfCard(card));
  const textOf = useSetInLine();
  const saidOf = useSetsSaid();
  const done = sets.filter(isDone);
  const changes = now === undefined || settings === null ? [] : changesSince(card, now, settings);
  const notDone = notDoneMessage(workingSetsOf(sets).length - workingSetsOf(done).length);
  const rest = [
    ...(changes.length === 0 ? [] : [changes.map(t).join(', ')]),
    ...(notDone === null ? [] : [format(notDone)]),
  ];
  const name = useExerciseName(exerciseKeyOf(card));
  return {
    type: now?.type ?? card.type,
    name,
    line: listed([...done.map((set) => textOf(looks, set)), ...rest]),
    said: [name, saidOf(done, looks), ...rest].join('. '),
  };
};
