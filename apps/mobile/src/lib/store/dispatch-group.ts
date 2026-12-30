import type { Command, ImplementedKind } from '@setvik/shared/commands';
import type { MessageRef } from '@setvik/shared/i18n';

import { ERROR_KIND } from '../errors/constants';
import type { ReportError } from '../errors/error-sink';
import {
  type AnyDispatchInput,
  type Dispatch,
  DISPATCH_FAILURE,
  type DispatchFailure,
  type DispatchResult,
} from './dispatch-types';
import type { GestureRunner } from './gesture';
import { failureMessageOf } from './toast-message';
import { showToast, TOAST_KIND, type ToastRequest, type ToastStore } from './toast-store';

// One gesture that is several commands, and the toast's "Undo" of such a gesture. All or
// nothing on the phone: they run inside one savepoint; a refusal, or a command without an
// inverse in a group that has an "Undo" and does not name it, rolls the savepoint back (SQLite and the
// store) and shows why.

/** What the toast of an applied group says beside its "Undo"; or that it has neither. */
type GroupOptions =
  | {
      /** A function is asked once the group is written: it says what the commands made of the rows. */
      readonly message: MessageRef | (() => MessageRef);
      /** What the screen does once the "Undo" was applied. */
      readonly onUndone?: () => void;
      /** The command without an inverse whose rows the "Undo" leaves as they are, as the caller means it. */
      readonly stays?: ImplementedKind;
    }
  | { readonly undoable: false };

export type DispatchGroup = (
  inputs: readonly AnyDispatchInput[],
  options: GroupOptions,
) => readonly DispatchResult[];

const noUndo = { undoable: false } as const;

/** Thrown inside the savepoint to roll it back; never leaves this module. */
class RolledBack extends Error {}

const ROLLED_BACK: DispatchResult = {
  ok: false,
  reason: DISPATCH_FAILURE.LocalApplyFailed,
  detail: 'rolled back with its gesture',
};

/** Runs `fn` in the gesture; `abort()` rolls everything back. False when rolled back. */
const allOrNothing = (gesture: GestureRunner, fn: (abort: () => never) => void): boolean => {
  const abort = (): never => {
    throw new RolledBack();
  };
  try {
    gesture(() => {
      fn(abort);
    });
    return true;
  } catch (error) {
    if (error instanceof RolledBack) return false;
    throw error;
  }
};

/**
 * Runs inverses newest first as one gesture: all applied, or none. Null when applied, else why the first
 * one was not.
 */
export const runInverses = (
  dispatch: Dispatch,
  inverses: readonly Command[],
  gesture: GestureRunner,
): DispatchFailure | null => {
  let failure: DispatchFailure | null = null;
  allOrNothing(gesture, (abort) => {
    for (const inverse of inverses) {
      const result = dispatch(inverse, noUndo);
      if (!result.ok) {
        failure = result.reason;
        abort();
      }
    }
  });
  return failure;
};

type GroupDeps = {
  readonly dispatch: Dispatch;
  readonly toasts: ToastStore;
  readonly gesture: GestureRunner;
  readonly report: ReportError;
};

/**
 * A group never throws: one whose transaction could not begin or end is reported, and rolled back as a
 * refused one is. It answers for each input, also for one it did not come to.
 */
export const createDispatchGroup =
  ({ dispatch, toasts, gesture, report }: GroupDeps): DispatchGroup =>
  (inputs, options) => {
    const undo = 'message' in options ? options : null;
    const results: DispatchResult[] = [];
    const inverses: Command[] = [];
    const apply = (abort: () => never): void => {
      for (const input of inputs) {
        // The union of inputs joins Dispatch's generic; each input is one kind's own shape.
        const result = dispatch(input as Command, noUndo);
        results.push(result);
        if (!result.ok) abort();
        else if (result.inverse !== null) inverses.unshift(result.inverse);
        else if (undo !== null && input.kind !== undo.stays) abort();
      }
    };
    const isDone = (): boolean => {
      try {
        return allOrNothing(gesture, apply);
      } catch (error) {
        report(ERROR_KIND.LocalApply, 'a group of commands not applied', error);
        return false;
      }
    };
    const say = (toastOf: () => ToastRequest): void => {
      try {
        showToast(toasts, toastOf());
      } catch (error) {
        report(ERROR_KIND.LocalApply, 'the toast of a group not shown', error);
      }
    };
    if (!isDone()) {
      say(() => ({
        kind: TOAST_KIND.Refusal,
        message: failureMessageOf(results.find(({ ok }) => !ok)),
      }));
      return inputs.map((_, n) => {
        const result = results[n];
        return result === undefined || result.ok ? ROLLED_BACK : result;
      });
    }
    if (undo !== null && inverses.length > 0) {
      const { message, onUndone } = undo;
      say(() => ({
        kind: TOAST_KIND.Undo,
        message: typeof message === 'function' ? message() : message,
        inverses,
        onUndone,
      }));
    }
    return results;
  };
