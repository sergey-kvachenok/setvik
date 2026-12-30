import {
  type Command,
  describeCommand,
  type ReadModel,
  REFUSAL_REASON,
  type RefusalReason,
} from '@setvik/shared/commands';
import { MESSAGE_KEY, type MessageKey, type MessageRef } from '@setvik/shared/i18n';

import { DISPATCH_FAILURE, type DispatchOptions, type DispatchResult } from './dispatch-types';

/**
 * What the toast of a command says; null: it has none. The gesture's own text comes before the
 * description, which reads the model as it is before the command is applied.
 */
export const toastMessageOf = (
  command: Command,
  model: ReadModel,
  { undoable = true, message }: DispatchOptions,
): MessageRef | null => {
  if (!undoable) return null;
  if (message !== undefined) return message;
  const description = describeCommand(command, model);
  return description?.ok === true ? description.message : null;
};

/** The refusals the user can tell the reason of. */
const REFUSED_TEXT: Partial<Record<RefusalReason, MessageKey>> = {
  // The workout of the gesture ended or went while its screen was open.
  [REFUSAL_REASON.WorkoutNotFound]: MESSAGE_KEY.ToastWorkoutGone,
  [REFUSAL_REASON.WorkoutFinished]: MESSAGE_KEY.ToastWorkoutGone,
  // The pause came while its screen was open (requirements 5.8).
  [REFUSAL_REASON.WorkoutPaused]: MESSAGE_KEY.ToastWorkoutPaused,
  // The set of the gesture is timed.
  [REFUSAL_REASON.WorkoutSetRuns]: MESSAGE_KEY.ToastStopSetFirst,
};

/** What the toast of a gesture that was not applied says: why, when it is something the user can tell. */
export const failureMessageOf = (result: DispatchResult | undefined): MessageRef => {
  const said =
    result?.ok === false && result.reason === DISPATCH_FAILURE.Refused
      ? REFUSED_TEXT[result.refusal]
      : undefined;
  return { key: said ?? MESSAGE_KEY.ToastGestureFailed };
};
