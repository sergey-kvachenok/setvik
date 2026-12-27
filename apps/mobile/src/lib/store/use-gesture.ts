import { type ImplementedKind } from '@tally/shared/commands';

import type { DispatchInput, DispatchOptions } from './dispatch-types';
import { dispatchCommand } from './dispatcher-registry';
import { showRefused } from './show-message';
import { failureMessageOf } from './toast-message';

export type Gesture = <K extends ImplementedKind>(
  input: DispatchInput<K>,
  options?: DispatchOptions,
) => boolean;

/** The same without a component: what the app does by itself, and the answer of a notification. */
export const applyGesture: Gesture = (input, options) => {
  const result = dispatchCommand(input, options);
  if (!result.ok) showRefused(failureMessageOf(result));
  return result.ok;
};

/** One command of a tap: false when it could not be applied, which is said. Stable identity. */
export const useGesture = (): Gesture => applyGesture;
