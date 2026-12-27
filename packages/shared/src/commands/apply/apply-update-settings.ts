import { type CurrentTimer, isRestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import type { RowChange } from './row-change';
import {
  applied,
  deleteRow,
  previousValues,
  refuse,
  updateRow,
  upsertRow,
} from './row-change-builders';

/** The rest that runs goes; a set runs on, and no rest and no set follow it by themselves (requirements 5.4). */
const withoutRests = (timer: CurrentTimer): RowChange =>
  isRestTimer(timer)
    ? deleteRow(TABLE_NAME.CurrentTimer, timer.id)
    : upsertRow(TABLE_NAME.CurrentTimer, { ...timer, goesOn: false });

/**
 * Settings: only the given fields change; undo restores their previous values. «Таймер отдыха» switched off
 * ends the rest that runs, and nothing brings that one back (requirements 5.3). It is a setting of the app and no
 * action of the workout, so it is taken while that is paused too.
 */
export const applyUpdateSettings: Applier<typeof COMMAND_KIND.UpdateSettings> = (
  model,
  command,
) => {
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const patch = command.payload;
  const timer = patch.restTimerEnabled === false ? model.getCurrentTimer() : null;
  const ended = timer === null ? [] : [withoutRests(timer)];
  const inverse = {
    kind: COMMAND_KIND.UpdateSettings,
    payload: previousValues(settings, patch),
  };
  const changes = [updateRow(TABLE_NAME.UserSettings, settings.id, patch), ...ended];
  return { ...applied(changes, inverse), actionAt: null };
};
