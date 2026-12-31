import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise } from '../../model/workout';
import { mayBeRaised, raisedSets } from '../../program/weight-hint';
import { hasDoneWorkingSet, isDone } from '../../workout/card-sets';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { changeableCardOf, standingCardOf } from './changeable-of';
import type { RowChange } from './row-change';
import { applied, refuse, upsertRow } from './row-change-builders';

// The two answers to the hint of more weight (requirements 5.2 «Подсказка прогрессии»). Whether the last time gives a
// reason for it the card says (program/weight-hint.ts); that it was answered is kept with the exercise.

const answered = (card: WorkoutExercise, isWeightHintAnswered: boolean): RowChange =>
  upsertRow(TABLE_NAME.WorkoutExercises, { ...card, isWeightHintAnswered });

/** «Взять 105 кг»: every working set with a weight gets one step more, or none does. */
export const applyRaiseWorkoutWeights: Applier<typeof COMMAND_KIND.RaiseWorkoutWeights> = (
  model,
  { payload: { id } },
) => {
  const found = changeableCardOf(model, id);
  if (!found.ok) return found;
  const { card } = found;
  if (card.isWeightHintAnswered) return refuse(REFUSAL_REASON.WeightHintAnswered);
  const sets = model.getWorkoutSets([id]);
  if (hasDoneWorkingSet(sets)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  const raised = mayBeRaised(card) ? raisedSets(card, sets) : [];
  if (raised.length === 0) return refuse(REFUSAL_REASON.ValueNotRecorded);
  return applied(
    [
      answered(card, true),
      ...raised.map(({ set, weight }) => upsertRow(TABLE_NAME.WorkoutSets, { ...set, weight })),
    ],
    {
      kind: COMMAND_KIND.UndoRaiseWorkoutWeights,
      payload: {
        id,
        sets: raised.map(({ set, had, weight }) => ({ id: set.id, had, got: weight })),
      },
    },
  );
};

/** The «Отменить» of that: a set that was done or changed since keeps what it has, and the hint is there again. */
export const applyUndoRaiseWorkoutWeights: Applier<typeof COMMAND_KIND.UndoRaiseWorkoutWeights> = (
  model,
  { payload: { id, sets: raised } },
) => {
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  return applied([
    answered(found.card, false),
    ...model.getWorkoutSets([id]).flatMap((set) => {
      const was = raised.find((one) => one.id === set.id);
      return was === undefined || isDone(set) || set.weight !== was.got
        ? []
        : [upsertRow(TABLE_NAME.WorkoutSets, { ...set, weight: was.had })];
    }),
  ]);
};

/** «✕»: the numbers stay as they are. */
export const applyHideWeightHint: Applier<typeof COMMAND_KIND.HideWeightHint> = (
  model,
  { payload: { id } },
) => {
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  const { card } = found;
  if (card.programExerciseId === null) return refuse(REFUSAL_REASON.ProgramExerciseNotFound);
  return card.isWeightHintAnswered
    ? refuse(REFUSAL_REASON.WeightHintAnswered)
    : applied([answered(card, true)]);
};
