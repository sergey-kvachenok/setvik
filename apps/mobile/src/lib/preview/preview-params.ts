import {
  DEFAULT_THEME,
  THEME_MODE,
  THEME_NAME,
  type ThemeMode,
  type ThemeName,
} from '@setvik/shared/model';

import { DATABASE_REFUSAL, type DatabaseRefusal } from '../db/database-refused';
import {
  PREVIEW_DATABASE_OPENS,
  PREVIEW_HISTORY,
  PREVIEW_PROGRAMS,
  PREVIEW_QUERY,
  PREVIEW_WORKOUT,
  type PreviewHistory,
  type PreviewPrograms,
  type PreviewWorkout,
} from './preview-query';

// Web screen previews (decisions/platform.md): the URL picks the theme, the mode and the
// workout, the programs and the history of any screen, e.g. /today?theme=clay&mode=dark&workout=several. Never read on a phone.

export type PreviewParams = {
  readonly theme: ThemeName;
  readonly mode: ThemeMode;
  readonly workout: PreviewWorkout;
  readonly programs: PreviewPrograms;
  readonly history: PreviewHistory;
  readonly database: DatabaseRefusal | typeof PREVIEW_DATABASE_OPENS;
};

const oneOf = <T extends string>(values: readonly T[], value: string | null, fallback: T): T =>
  values.find((v) => v === value) ?? fallback;

/** The preview's parameters from a query string; unknown values fall back to the defaults. */
export const parsePreviewParams = (search: string): PreviewParams => {
  const params = new URLSearchParams(search);
  return {
    theme: oneOf(Object.values(THEME_NAME), params.get(PREVIEW_QUERY.Theme), DEFAULT_THEME),
    mode: oneOf(Object.values(THEME_MODE), params.get(PREVIEW_QUERY.Mode), THEME_MODE.Light),
    workout: oneOf(
      Object.values(PREVIEW_WORKOUT),
      params.get(PREVIEW_QUERY.Workout),
      PREVIEW_WORKOUT.None,
    ),
    programs: oneOf(
      Object.values(PREVIEW_PROGRAMS),
      params.get(PREVIEW_QUERY.Programs),
      PREVIEW_PROGRAMS.Several,
    ),
    history: oneOf(
      Object.values(PREVIEW_HISTORY),
      params.get(PREVIEW_QUERY.History),
      PREVIEW_HISTORY.None,
    ),
    database: oneOf(
      [PREVIEW_DATABASE_OPENS, ...Object.values(DATABASE_REFUSAL)],
      params.get(PREVIEW_QUERY.Database),
      PREVIEW_DATABASE_OPENS,
    ),
  };
};
