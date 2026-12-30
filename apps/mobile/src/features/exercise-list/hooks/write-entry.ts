import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import {
  MESSAGE_KEY,
  type MessageRef,
  replacedMessage,
  supersetMessage,
} from '@setvik/shared/i18n';

import type { AnyDispatchInput } from '@/lib/store/dispatch-types';
import { dispatchGroup } from '@/lib/store/dispatcher-registry';
import { showDone } from '@/lib/store/show-message';

import type { EntryPlace } from '../lib/entry-place';

/** The exercise that enters. */
export type Entering = {
  readonly name: string;
  /** It is a new one: created in the library in the same gesture; null: it is there. */
  readonly created: PayloadOf<typeof COMMAND_KIND.CreateExercise> | null;
};

/** What writes an exercise into one list: the running workout, or a workout of a program. */
export type EntryWriter = {
  /** At its end. */
  readonly add: AnyDispatchInput;
  readonly replace: (replacedId: string) => AnyDispatchInput;
  /** The one that was added, with `partnerId`. */
  readonly join: (partnerId: string) => AnyDispatchInput;
  /** The name of the exercise of a row. */
  readonly nameOf: (id: string) => string;
  /** The names in the superset of a row, as the store has it by then. */
  readonly namesWith: (id: string) => readonly string[];
  /** What the screen does once «Отменить» was applied: at the row that was replaced or joined. */
  readonly onUndone?: (id: string) => void;
};

/** The commands of an entry at its place, and what the toast with «Отменить» says; null: it has none. */
const entryAt = (
  { replacedId, partnerId }: EntryPlace,
  name: string,
  { add, replace, join, nameOf, namesWith }: EntryWriter,
): {
  readonly inputs: readonly AnyDispatchInput[];
  readonly undo: {
    readonly atId: string;
    readonly message: MessageRef | (() => MessageRef);
  } | null;
} => {
  if (replacedId !== null) {
    const message = replacedMessage(nameOf(replacedId), name);
    return { inputs: [replace(replacedId)], undo: { atId: replacedId, message } };
  }
  if (partnerId === null) return { inputs: [add], undo: null };
  const message = () => supersetMessage(namesWith(partnerId));
  return { inputs: [add, join(partnerId)], undo: { atId: partnerId, message } };
};

/**
 * Puts an exercise into a list (requirements 5.5, 5.6): at its end, with a message; instead of another one, or in
 * a superset with one, with an «Отменить». A new one is created in the same gesture: both are written, or neither,
 * and «Отменить» leaves it in the library. False when it could not enter, which is said.
 */
export const writeEntry = (
  place: EntryPlace,
  { name, created }: Entering,
  writer: EntryWriter,
): boolean => {
  const { inputs, undo } = entryAt(place, name, writer);
  const isWritten = dispatchGroup(
    created === null
      ? inputs
      : [{ kind: COMMAND_KIND.CreateExercise, payload: created }, ...inputs],
    undo === null
      ? { undoable: false }
      : {
          message: undo.message,
          onUndone: () => writer.onUndone?.(undo.atId),
          stays: COMMAND_KIND.CreateExercise,
        },
  ).every(({ ok }) => ok);
  if (isWritten && undo === null) {
    const key = created === null ? MESSAGE_KEY.ToastWorkoutAdded : MESSAGE_KEY.ToastWorkoutCreated;
    showDone({ key, params: { name } });
  }
  return isWritten;
};
