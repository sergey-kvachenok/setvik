import { isRestTimer, type RestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import { withRestMoved } from '../../workout/rest';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';
import { restEndedAt } from './timer-changes';

// The buttons of the rest (requirements 5.3). It begins with the set done before it and is recorded with the
// one after it: set-done.ts.

const runningRestOf = (model: ReadModel, setId: string): Found<{ readonly rest: RestTimer }> => {
  const timer = model.getCurrentTimer();
  return isRestTimer(timer) && timer.setId === setId
    ? { ok: true, rest: timer }
    : refuse(REFUSAL_REASON.RestNotFound);
};

/** «−15 с», «+15 с»: of this rest only, never of the planned one. */
export const applyMoveRestEnd: Applier<typeof COMMAND_KIND.MoveRestEnd> = (model, command) => {
  const { setId, bySec } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  return applied([upsertRow(TABLE_NAME.CurrentTimer, withRestMoved(found.rest, bySec))]);
};

/** «Начать подход»: the rest is over, and waits for the set to be recorded with it. */
export const applyEndRest: Applier<typeof COMMAND_KIND.EndRest> = (model, command) => {
  const { setId, endedAt } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  return applied(restEndedAt(found.rest, endedAt));
};
