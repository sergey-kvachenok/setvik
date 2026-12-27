import { isRestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { applied, deleteRow, previousValues, refuse, updateRow } from './row-change-builders';

/**
 * Settings: only the given fields change; undo restores their previous values. «Таймер отдыха» switched off
 * ends the rest that runs, and nothing brings that one back (requirements 5.3).
 */
export const applyUpdateSettings: Applier<typeof COMMAND_KIND.UpdateSettings> = (
  model,
  command,
) => {
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const patch = command.payload;
  const timer = patch.restTimerEnabled === false ? model.getCurrentTimer() : null;
  const ended = isRestTimer(timer) ? [deleteRow(TABLE_NAME.CurrentTimer, timer.id)] : [];
  return applied([updateRow(TABLE_NAME.UserSettings, settings.id, patch), ...ended], {
    kind: COMMAND_KIND.UpdateSettings,
    payload: previousValues(settings, patch),
  });
};
