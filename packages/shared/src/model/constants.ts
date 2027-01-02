// Global domain constants. Locales, theme names, units: named once, reused everywhere.

export const LOCALE = { Ru: 'ru', En: 'en', Pl: 'pl' } as const;
export type Locale = (typeof LOCALE)[keyof typeof LOCALE];
export const LOCALES: readonly Locale[] = [LOCALE.Ru, LOCALE.En, LOCALE.Pl];
/** The language when the phone's is none of LOCALES (requirements 8, «Язык»). */
export const FALLBACK_LOCALE: Locale = LOCALE.En;

export const THEME_NAME = { Chalk: 'chalk', Clay: 'clay', Steel: 'steel', Night: 'night' } as const;
export type ThemeName = (typeof THEME_NAME)[keyof typeof THEME_NAME];
export const DEFAULT_THEME: ThemeName = THEME_NAME.Chalk;

export const THEME_MODE = { System: 'system', Light: 'light', Dark: 'dark' } as const;
export type ThemeMode = (typeof THEME_MODE)[keyof typeof THEME_MODE];
export const DEFAULT_THEME_MODE: ThemeMode = THEME_MODE.System;

export const COLOR_SCHEME = { Light: 'light', Dark: 'dark' } as const;
export type ColorScheme = (typeof COLOR_SCHEME)[keyof typeof COLOR_SCHEME];

export const WEIGHT_UNIT = { Kg: 'kg', Lb: 'lb' } as const;
export type WeightUnit = (typeof WEIGHT_UNIT)[keyof typeof WEIGHT_UNIT];
export const DISTANCE_UNIT = { Km: 'km', Mi: 'mi' } as const;
export type DistanceUnit = (typeof DISTANCE_UNIT)[keyof typeof DISTANCE_UNIT];

/** How the timers signal (requirements 8, «Сигнал таймера»): one of the two. */
export const TIMER_SIGNAL = { Vibration: 'vibration', Sound: 'sound' } as const;

/**
 * A rest in seconds (requirements 2.3 «Отдых», 4.6 «Ввод с клавиатуры»): «0:00» is no rest, any
 * other planned rest is from REST_MIN_SEC to REST_MAX_SEC; the default rest is DEFAULT_REST_SEC. A rest that
 * runs is moved past them, and one that was taken is as long as it was.
 */
export const REST_NONE_SEC = 0;
export const REST_MIN_SEC = 5;
export const REST_MAX_SEC = 600;
export const DEFAULT_REST_SEC = 90;
/** One tap of − or + on a rest: on a planned one and on the one that runs (requirements 2.3, 5.3). */
export const REST_STEP_SEC = 15;

/** «Приготовьтесь» between «Старт» and the time of a set (requirements 5.4). */
export const SET_PREPARATION_SEC = 5;
/** The short signals before the time of a set: one at each of its last seconds (requirements 5.4 «Сигналы»). */
export const SHORT_SIGNALS = 3;

/** The signals of the timers (requirements 5.4). How each feels and sounds: SignalPlayer.kt of the app. */
export const SIGNAL = {
  Short: 'short',
  /** The long one, as a set starts. */
  Start: 'start',
  /** At the end of a set and of a rest. */
  End: 'end',
} as const;
export type Signal = (typeof SIGNAL)[keyof typeof SIGNAL];

export const MS_PER_SECOND = 1_000;

/** Undo toast lifetime: every destructive action is reversible for this long (UI principles). */
export const UNDO_WINDOW_MS = 5_000;

/** The periods of «Прогресс» (requirements 7.1), in the order they are offered. */
export const PERIOD = {
  Month: 'month',
  Year: 'year',
  CalendarYear: 'calendar_year',
  AllTime: 'all_time',
} as const;
export type PeriodKind = (typeof PERIOD)[keyof typeof PERIOD];
