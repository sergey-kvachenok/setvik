import type { MessageRef } from '@setvik/shared/i18n';

import { dismissToast, showToast, TOAST_KIND, type ToastRequest, toastStore } from './toast-store';

/** Says that a choice, a typed text or a gesture was not taken; nothing changed. */
export const showRefused = (message: MessageRef): void => {
  showToast(toastStore, { kind: TOAST_KIND.Refusal, message });
};

/** Says what a gesture without «Отменить» did. */
export const showDone = (message: MessageRef): void => {
  showToast(toastStore, { kind: TOAST_KIND.Done, message });
};

/**
 * Says what a choice in an open form did, with an «Отменить» that only the form takes back: nothing is saved yet.
 * What it returns takes the message away, for the form that is closed.
 */
export const showUndoable = (message: MessageRef, onUndone: () => void): (() => void) => {
  const toast: ToastRequest = { kind: TOAST_KIND.Undo, message, inverses: [], onUndone };
  showToast(toastStore, toast);
  return () => {
    dismissToast(toastStore, toast);
  };
};
