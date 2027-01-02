// The preview URL's query and the page state that answers it (decisions/platform.md). No
// imports: scripts/screenshots.mjs reads this file directly, so it builds its URLs and checks
// its pages with the same keys the preview parses and writes.

/** Query keys of a preview URL: the theme, the mode, the workout, the programs and the finished workouts it opens with, and whether its database opens. */
export const PREVIEW_QUERY = {
  Theme: 'theme',
  Mode: 'mode',
  Workout: 'workout',
  Programs: 'programs',
  History: 'history',
  Database: 'database',
} as const;
type PreviewQueryKey = (typeof PREVIEW_QUERY)[keyof typeof PREVIEW_QUERY];

/** A preview's selection as the URL carries it: one value per query key. */
type PreviewSelection = Readonly<Record<PreviewQueryKey, string>>;

/** The own groups of a preview: two that are in the library, one with an exercise, and one in the archive. */
export const PREVIEW_GROUP = {
  Own: '00000000-0000-4000-8000-000000000111',
  Empty: '00000000-0000-4000-8000-000000000112',
  Archived: '00000000-0000-4000-8000-000000000113',
} as const;

/** The own exercises of a preview: one in a group, one without, one of cardio, one of the group in the archive and one of an own group. */
export const PREVIEW_EXERCISE = {
  InGroup: '00000000-0000-4000-8000-000000000101',
  WithoutGroup: '00000000-0000-4000-8000-000000000102',
  Cardio: '00000000-0000-4000-8000-000000000103',
  InOwnGroup: '00000000-0000-4000-8000-000000000104',
  InArchivedGroup: '00000000-0000-4000-8000-000000000105',
} as const;

/** Two more, of the longest names there may be: of words, and of one word. Only what is named LongestNames here has them. */
export const PREVIEW_LONGEST_NAMED = {
  Words: '00000000-0000-4000-8000-000000000106',
  OneWord: '00000000-0000-4000-8000-000000000107',
} as const;

/** The exercises of the catalog a preview opens: two as the catalog has them, one the user renamed and edited, one in the archive, one with a time and cardio with a time, and one of a long name. */
export const PREVIEW_CATALOG = {
  Untouched: 'deadlift',
  LongName: 'chin-up',
  /** With the sides apart, of PREVIEW_WORKOUT.Sides. */
  Sided: 'dumbbell-row',
  Squat: 'back-squat',
  Edited: 'barbell-bench-press',
  Archived: 'leg-press',
  Timed: 'plank',
  TimedCardio: 'running',
} as const;

/** The ready programs the previews take: one of the first level, and one of another. */
export const PREVIEW_READY_PROGRAM = {
  Beginner: 'full-body-3x5',
  Other: 'upper-lower',
} as const;

/** What the user of a preview calls the own exercise of a group, the renamed one of the catalog, those of the longest names, and the own groups. */
export const PREVIEW_NAME = {
  InGroup: 'Тяга в Смите к поясу',
  Edited: 'Жим лёжа с паузой',
  LongestWords: 'Подтягивания обратным узким хватом с дополнительным весом 60',
  LongestWord: 'Подтягивание'.repeat(5),
  OwnGroup: 'Мои базовые',
  ArchivedGroup: 'Старая программа',
} as const;

/**
 * The running workout of a preview: none; one without exercises; one exercise at its first, a middle and
 * its last set, and one with nothing in its sets; the own exercise of a group (PREVIEW_EXERCISE), begun;
 * several exercises, the first finished, the second begun, the third not; one exercise after finished
 * workouts, which only this one and that of the sides have; two exercises, the first with a rest that runs, or is over; an
 * exercise with a time, or cardio with one, begun; and one with a time whose set runs, or runs past its plan,
 * before another exercise; a superset of two in its second round, before another exercise; one of an exercise
 * with a time, at the tenth of its twelve sets, and one of a long name; the most sets with the largest
 * numbers, in an exercise and in a superset; the longest names, in both; and a paused one, with a set done,
 * without, with one that nobody stopped, and days ago.
 */
export const PREVIEW_WORKOUT = {
  None: 'none',
  Empty: 'empty',
  First: 'first',
  Middle: 'middle',
  Last: 'last',
  Unfilled: 'unfilled',
  Own: 'own',
  Several: 'several',
  Past: 'past',
  /** Three sets with the sides apart, the first of them done with less on the right one, after a last time of the same. */
  Sides: 'sides',
  /** Four sets with one number, but for the first, which was done by the sides; under it an exercise with them apart. */
  BothKinds: 'both-kinds',
  Resting: 'resting',
  RestOver: 'rest-over',
  Timed: 'timed',
  TimedCardio: 'timed-cardio',
  TimedRunning: 'timed-running',
  TimedOver: 'timed-over',
  TimedResting: 'timed-resting',
  Superset: 'superset',
  /** No set of it is done. */
  SupersetToBegin: 'superset-to-begin',
  SupersetTimed: 'superset-timed',
  Limits: 'limits',
  LongestNames: 'longest-names',
  Paused: 'paused',
  PausedUndone: 'paused-undone',
  PausedRunning: 'paused-running',
  PausedDays: 'paused-days',
} as const;
export type PreviewWorkout = (typeof PREVIEW_WORKOUT)[keyof typeof PREVIEW_WORKOUT];

/**
 * The programs of a preview: none; an active one of four workouts, of which the second is the next, and another
 * of two; the same two of the longest names there may be, of words and of one word. In the first workout: an exercise
 * with sets that are the same, a superset of two, the second of which has a rest and sets of its own there, one of the
 * archive and one with a time; in the second: two that stand alone; in the others: nothing. In the middle of its round
 * the active one has seven: the first is done, the second passed over, and the third, which was done before, is next.
 * Alone in its program, the first workout has two exercises, and the last time all sets of one were done as planned.
 * Two more programs are in the archive, and with the longest names one.
 */
export const PREVIEW_PROGRAMS = {
  None: 'none',
  Several: 'several',
  LongestNames: 'longest-names',
  InRound: 'in-round',
  OneWorkout: 'one-workout',
  Archived: 'archived',
} as const;
export type PreviewPrograms = (typeof PREVIEW_PROGRAMS)[keyof typeof PREVIEW_PROGRAMS];

/** The two programs, the first one of the archive, and the first workouts of the active one. */
export const PREVIEW_PROGRAM = {
  Active: '00000000-0000-4000-8000-000000000121',
  Other: '00000000-0000-4000-8000-000000000122',
  Archived: '00000000-0000-4000-8000-000000000123',
} as const;
export const PREVIEW_PROGRAM_WORKOUT = {
  First: '00000000-0000-4000-8000-000000000131',
  Next: '00000000-0000-4000-8000-000000000132',
  Third: '00000000-0000-4000-8000-000000000133',
  Empty: '00000000-0000-4000-8000-000000000134',
} as const;

/**
 * The finished workouts of a preview, besides those its workout or its programs bring: none; many, the last of them on the day
 * before, and among them two on one day, one with each thing that is said of a past exercise, and one of the year before; one
 * that has just ended; two of one day with the longest names; the many again, of which only this month can be read; and a history
 * that cannot be read.
 */
export const PREVIEW_HISTORY = {
  None: 'none',
  Several: 'several',
  JustFinished: 'just-finished',
  LongestNames: 'longest-names',
  UnreadableMonths: 'unreadable-months',
  Unreadable: 'unreadable',
} as const;
export type PreviewHistory = (typeof PREVIEW_HISTORY)[keyof typeof PREVIEW_HISTORY];

/** The database of a preview opens; the other values are the reasons it is refused (DATABASE_REFUSAL). */
export const PREVIEW_DATABASE_OPENS = 'opens';

/** The selection of a preview: the one place values meet their keys. */
export const previewSelection = (
  theme: string,
  mode: string,
  workout: PreviewWorkout = PREVIEW_WORKOUT.None,
  database: string = PREVIEW_DATABASE_OPENS,
  programs: PreviewPrograms = PREVIEW_PROGRAMS.Several,
  history: PreviewHistory = PREVIEW_HISTORY.None,
): PreviewSelection => ({
  [PREVIEW_QUERY.Theme]: theme,
  [PREVIEW_QUERY.Mode]: mode,
  [PREVIEW_QUERY.Workout]: workout,
  [PREVIEW_QUERY.Programs]: programs,
  [PREVIEW_QUERY.History]: history,
  [PREVIEW_QUERY.Database]: database,
});

/** The query string that opens a preview in `selection`. */
export const previewSearch = (selection: PreviewSelection): string =>
  `?${new URLSearchParams(
    Object.values(PREVIEW_QUERY).map((key) => [key, selection[key]]),
  ).toString()}`;

/** The attribute of the page root that holds what the preview's store applies for `key`. */
export const previewStateAttribute = (key: PreviewQueryKey): string => `data-preview-${key}`;
