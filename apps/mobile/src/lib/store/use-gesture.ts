import { type ImplementedKind } from '@setvik/shared/commands';
import type { MessageRef } from '@setvik/shared/i18n';

import type { DispatchInput, DispatchOptions, DispatchResult } from './dispatch-types';
import { dispatchCommand } from './dispatcher-registry';
import { showDone, showRefused } from './show-message';
import { failureMessageOf } from './toast-message';

export type Gesture = <K extends ImplementedKind>(
  input: DispatchInput<K>,
  options?: DispatchOptions,
) => boolean;

/** The answer of a gesture: whether it was applied; why it was not is said. */
const isApplied = (result: DispatchResult): boolean => {
  if (!result.ok) showRefused(failureMessageOf(result));
  return result.ok;
};

/** The same without a component: what the app does by itself, and the answer of a notification. */
export const applyGesture: Gesture = (input, options) => isApplied(dispatchCommand(input, options));

/** The same of a gesture that always says what it did: with an «Отменить» when the command gave one. */
export const applyAndSay = <K extends ImplementedKind>(
  input: DispatchInput<K>,
  said: { readonly message: MessageRef; readonly onUndone?: () => void },
): boolean => {
  const result = dispatchCommand(input, said);
  if (result.ok && result.inverse === null) showDone(said.message);
  return isApplied(result);
};

/** One command of a tap: false when it could not be applied, which is said. Stable identity. */
export const useGesture = (): Gesture => applyGesture;
