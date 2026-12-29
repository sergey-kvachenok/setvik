import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { standingCardOf } from './changeable-of';
import { rowsJoined, rowsLeft, rowsUnjoined } from './list-gestures';
import { applied } from './row-change-builders';
import { cardsWritten, standingBlocks } from './workout-blocks';

// A superset of the running workout is made and taken apart (requirements 5.6). No timer stands in the way, and
// none is touched: a rest goes on with the exercise whose set it follows.

/** «Суперсет с…», and one exercise dragged onto another. */
export const applyJoinSuperset: Applier<typeof COMMAND_KIND.JoinSuperset> = (model, command) => {
  const { id, withId } = command.payload;
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  const other = standingCardOf(model, withId);
  if (!other.ok) return other;
  const joined = rowsJoined(standingBlocks(model, found.card.workoutId), id, withId);
  return joined.ok
    ? applied(cardsWritten(joined.moved), {
        kind: COMMAND_KIND.UndoJoinSuperset,
        payload: joined.undo,
      })
    : joined;
};

/** The «Отменить» of that. */
export const applyUndoJoinSuperset: Applier<typeof COMMAND_KIND.UndoJoinSuperset> = (
  model,
  { payload },
) => {
  const found = standingCardOf(model, payload.id);
  if (!found.ok) return found;
  const blocks = standingBlocks(model, found.card.workoutId);
  return applied(cardsWritten(rowsUnjoined(blocks, found.card, payload)));
};

/** «Убрать из суперсета». The requirements give it no «Отменить», so it has no inverse. */
export const applyLeaveSuperset: Applier<typeof COMMAND_KIND.LeaveSuperset> = (model, command) => {
  const found = standingCardOf(model, command.payload.id);
  if (!found.ok) return found;
  const left = rowsLeft(standingBlocks(model, found.card.workoutId), found.card);
  return left.ok ? applied(cardsWritten(left.moved)) : left;
};
