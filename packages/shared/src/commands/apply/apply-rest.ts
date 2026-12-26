import type { CurrentRest } from '../../model/current-rest';
import { TABLE_NAME } from '../../model/row-change-tables';
import { isRestRunning, withRestMoved } from '../../workout/rest';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';

// The buttons of the rest (requirements 5.3). It begins with the set done before it and is recorded with the
// one after it: apply-workout-sets.ts.

const runningRestOf = (model: ReadModel, setId: string): Found<{ readonly rest: CurrentRest }> => {
  const rest = model.getCurrentRest();
  return rest !== null && rest.setId === setId && isRestRunning(rest)
    ? { ok: true, rest }
    : refuse(REFUSAL_REASON.RestNotFound);
};

/** «−15 с», «+15 с»: of this rest only, never of the planned one. */
export const applyMoveRestEnd: Applier<typeof COMMAND_KIND.MoveRestEnd> = (model, command) => {
  const { setId, bySec } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  return applied([upsertRow(TABLE_NAME.CurrentRest, withRestMoved(found.rest, bySec))]);
};

/** «Начать подход»: the rest is over, and waits for the set to be recorded with it. */
export const applyEndRest: Applier<typeof COMMAND_KIND.EndRest> = (model, command) => {
  const { setId, endedAt } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  return applied([upsertRow(TABLE_NAME.CurrentRest, { ...found.rest, endedAt })]);
};
