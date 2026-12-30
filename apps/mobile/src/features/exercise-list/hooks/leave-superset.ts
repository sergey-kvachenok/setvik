import type { COMMAND_KIND } from '@setvik/shared/commands';
import { MESSAGE_KEY } from '@setvik/shared/i18n';

import type { DispatchInput } from '@/lib/store/dispatch-types';
import { showDone } from '@/lib/store/show-message';
import { applyGesture } from '@/lib/store/use-gesture';

type LeaveKind = typeof COMMAND_KIND.LeaveSuperset | typeof COMMAND_KIND.LeaveProgramSuperset;

/** «Убрать из суперсета» of an exercise of a list, by the command of that list; what it did is said. */
export const leaveSuperset = (input: DispatchInput<LeaveKind>): void => {
  if (applyGesture(input)) showDone({ key: MESSAGE_KEY.ToastSupersetLeft });
};
