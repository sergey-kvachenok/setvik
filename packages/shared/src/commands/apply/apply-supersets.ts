import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import {
  joinedBlocks,
  leftBlocks,
  movedBlocks,
  standingBlocks,
  supersetIdsOf,
  withCardBack,
  withoutCards,
} from './block-changes';
import { standingCardOf } from './changeable-of';
import { applied, refuse } from './row-change-builders';

// A superset is made and taken apart (requirements 5.6). No timer stands in the way, and none is touched: a
// rest goes on with the exercise whose set it follows.

/** «Суперсет с…», and one exercise dragged onto another. */
export const applyJoinSuperset: Applier<typeof COMMAND_KIND.JoinSuperset> = (model, command) => {
  const { id, withId } = command.payload;
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  const other = standingCardOf(model, withId);
  if (!other.ok) return other;
  const before = standingBlocks(model, found.card.workoutId);
  const joined = joinedBlocks(before, id, withId);
  if (joined === null) return refuse(REFUSAL_REASON.WorkoutCardsTogether);
  const { blocks, moved } = joined;
  return applied(movedBlocks(blocks), {
    kind: COMMAND_KIND.UndoJoinSuperset,
    payload: {
      id: moved.id,
      position: moved.position,
      superset: [...supersetIdsOf(before, moved.id)],
    },
  });
};

/** The «Отменить» of that: only the card that moved goes back, so all that was done since stays. */
export const applyUndoJoinSuperset: Applier<typeof COMMAND_KIND.UndoJoinSuperset> = (
  model,
  command,
) => {
  const { id, position, superset } = command.payload;
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  const others = withoutCards(
    standingBlocks(model, found.card.workoutId),
    (card) => card.id === id,
  );
  // The row as it is; only where it is to stand is of the payload.
  const back = withCardBack(others, { ...found.card, position }, superset);
  const blocks = back.map((block) => block.map((card) => (card.id === id ? found.card : card)));
  return applied(movedBlocks(blocks));
};

/** «Убрать из суперсета»: right after it. The requirements give it no «Отменить», so it has no inverse. */
export const applyLeaveSuperset: Applier<typeof COMMAND_KIND.LeaveSuperset> = (model, command) => {
  const found = standingCardOf(model, command.payload.id);
  if (!found.ok) return found;
  const { card } = found;
  const blocks = standingBlocks(model, card.workoutId);
  return supersetIdsOf(blocks, card.id).length === 0
    ? refuse(REFUSAL_REASON.WorkoutCardAlone)
    : applied(movedBlocks(leftBlocks(blocks, card)));
};
