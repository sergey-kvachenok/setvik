// The only module that knows screen paths and the order of the tabs. UI links consume these
// builders, never literals. No imports but of types: scripts/screenshots.mjs reads this file directly.

import type {
  EXERCISE_TYPE,
  ExerciseType,
  MuscleGroup,
  NumbersFrom,
  SetTimerMode,
} from './exercise-constants';
import type { GroupKey } from './group';

export const TAB = {
  Today: 'today',
  Program: 'program',
  Library: 'library',
  Progress: 'progress',
  Settings: 'settings',
} as const;
export type Tab = (typeof TAB)[keyof typeof TAB];

/** The tab bar, left to right (requirements 1). */
export const TABS = [
  TAB.Today,
  TAB.Program,
  TAB.Library,
  TAB.Progress,
  TAB.Settings,
] as const satisfies readonly Tab[];

/** The tab a cold start and the start route ("/") open: the first of the tab bar. */
export const FIRST_TAB: Tab = TABS[0];

/** In the place of a muscle group: the exercises that have none, and are not cardio (requirements 4.1). */
export const WITHOUT_GROUP = 'none';
/**
 * The lists of the library the app names itself. Cardio is in no group, so it is listed under its type;
 * an own group is listed under its id.
 */
export type LibraryGroup = MuscleGroup | typeof EXERCISE_TYPE.Cardio | typeof WITHOUT_GROUP;

/** What the form of a new exercise opens with, and with what when it is for the running workout. */
type NewExerciseParams = { readonly name?: string; readonly group?: GroupKey };
type NewWorkoutExerciseParams = {
  readonly workoutId: string;
  readonly name: string;
  /** The exercise of the workout it comes instead of. */
  readonly replacedId?: string | null;
  /** The one it is to be done in turns with. */
  readonly partnerId?: string | null;
};

/** The same for a workout of a program. */
type NewProgramExerciseParams = Omit<NewWorkoutExerciseParams, 'workoutId'> & {
  readonly programWorkoutId: string;
};

const queryOf = (params: Readonly<Record<string, string | null | undefined>>): string => {
  const given = Object.entries(params).flatMap(([key, value]) =>
    value === undefined || value === null ? [] : [`${key}=${encodeURIComponent(value)}`],
  );
  return given.length === 0 ? '' : `?${given.join('&')}`;
};

/** The parameter of a workout of a program that was just added. */
export const IS_NEW = 'isNew';
/** The parameter of the tab «Программа»: the id of a program another tab just added, whose name is to be typed. */
export const NEW_PROGRAM = 'newProgram';

const tabPath = (tab: Tab): string => `/(tabs)/${tab}`;

export const APP_ROUTES = {
  /** "/": the start route; it redirects to FIRST_TAB. */
  start: (): string => '/',
  tab: tabPath,
  /** «Сегодня» with an answer to the question of a forgotten workout: which one (writeAskedAbout), and the `end` it
   * offered (FORGOTTEN_END). */
  endForgotten: (answer: { readonly asked: string; readonly end: string }): string =>
    `${tabPath(TAB.Today)}${queryOf(answer)}`,
  /** A list of the library: a group of either kind, cardio, or the exercises without a group. */
  libraryGroup: (group: GroupKey): string => `${tabPath(TAB.Library)}/${group}`,
  /** The tab «Программа» with a program that was just added, its name to type. */
  newProgram: (id: string): string => `${tabPath(TAB.Program)}${queryOf({ [NEW_PROGRAM]: id })}`,
  /** A workout of a program, in its tab; a new one opens with its name to type. */
  programWorkout: (id: string, { isNew = false }: { readonly isNew?: boolean } = {}): string =>
    `${tabPath(TAB.Program)}/${id}${queryOf({ [IS_NEW]: isNew ? IS_NEW : null })}`,
  /** A workout of the history, in the tab «Прогресс». */
  pastWorkout: (id: string): string => `${tabPath(TAB.Progress)}/${id}`,
  archive: (): string => `${tabPath(TAB.Library)}/archive`,
  /** The form of an exercise, over the tabs: of a new one, and of one in the library: by the id
   * of an own one, the slug of a catalog one. */
  newExercise: (params: NewExerciseParams = {}): string => `/exercise/new${queryOf(params)}`,
  exercise: (id: string): string => `/exercise/${id}`,
  /** The running workout, over the tabs. */
  workout: (): string => '/workout',
  /** The form of an exercise of the library, by its id there, opened from the workout over it. */
  workoutExercise: (id: string): string => `/workout/exercise/${id}`,
  newWorkoutExercise: (params: NewWorkoutExerciseParams): string =>
    `/workout/new-exercise${queryOf(params)}`,
  /** The same two over a workout of a program. */
  programExercise: (params: { readonly programWorkoutId: string; readonly id: string }): string =>
    `/program-workout/exercise/${params.id}${queryOf({ programWorkoutId: params.programWorkoutId })}`,
  newProgramExercise: (params: NewProgramExerciseParams): string =>
    `/program-workout/new-exercise${queryOf(params)}`,
  /** What an exercise has of its own in a workout of a program, by the id of its row there. */
  programExerciseSettings: (id: string): string => `/program-workout/settings/${id}`,
} as const;

/** The testID of a tab's screen root (the screenshot script waits for it). */
export const tabScreenTestId = (tab: Tab): string => `screen-${tab}`;
/** The testID of a tab's button in the bar. */
export const tabTestId = (tab: Tab): string => `tab-${tab}`;

/** How the testIDs of the library's lists begin: all of a kind are found by it. */
export const LIBRARY_TEST_ID_PREFIX = {
  Type: 'library-type-',
  Group: 'library-group-',
  Exercise: 'library-exercise-',
  ArchivedGroup: 'library-archived-group-',
} as const;

/** The testIDs of the library (the screenshot script taps and reads them). */
export const LIBRARY_TEST_ID = {
  GroupScreen: 'screen-library-group',
  /** The mode «Порядок» of the main screen. */
  OrderScreen: 'screen-library-order',
  Search: 'library-search',
  NothingFound: 'library-nothing-found',
  /** «Создать «…»» under the search, and the line of the exercises without a group. */
  Create: 'library-create',
  /** «Возможно, это: …» under the name of a new exercise. */
  Lookalike: 'library-lookalike',
  WithoutGroup: 'library-without-group',
  /** «⋯» of the main screen or of a group, and its lines. */
  Menu: 'library-menu',
  OpenOrder: 'library-menu-order',
  OpenArchive: 'library-menu-archive',
  Rename: 'library-menu-rename',
  ToArchive: 'library-menu-to-archive',
  ArchiveSheet: 'library-archive-sheet',
  ArchiveScreen: 'screen-library-archive',
  ArchiveEmpty: 'library-archive-empty',
  /** Why a group is only looked at, and the button that brings it back. */
  GroupArchived: 'library-group-archived',
  ReturnGroup: 'library-return-group',
  /** «+ Группа», and the sheet with the name of a group: a new one, or one that is renamed. */
  NewGroup: 'library-new-group',
  GroupSheet: 'library-name-sheet',
  GroupName: 'library-name-sheet-field',
  /** A type of the filter; null is «Все». */
  type: (type: ExerciseType | null): string => `${LIBRARY_TEST_ID_PREFIX.Type}${type ?? 'all'}`,
  group: (group: GroupKey): string => `${LIBRARY_TEST_ID_PREFIX.Group}${group}`,
  exercise: (id: string): string => `${LIBRARY_TEST_ID_PREFIX.Exercise}${id}`,
  /** The rows of the archive end with a button each. */
  archivedGroup: (group: GroupKey): string => `${LIBRARY_TEST_ID_PREFIX.ArchivedGroup}${group}`,
  returnGroup: (group: GroupKey): string => `library-return-group-${group}`,
  returnExercise: (id: string): string => `library-return-exercise-${id}`,
} as const;

/** The testIDs of an exercise's form (the screenshot script taps and reads them). */
export const EXERCISE_TEST_ID = {
  Screen: 'screen-exercise',
  Name: 'exercise-name',
  /** The chips of «Что записывать». */
  Fields: 'exercise-fields',
  Units: 'exercise-units',
  Sets: 'exercise-sets',
  Rest: 'exercise-rest',
  WeightStep: 'exercise-weight-step',
  Sides: 'exercise-sides',
  Equipment: 'exercise-equipment',
  Note: 'exercise-note',
  Save: 'exercise-save',
  /** «История и прогресс». */
  History: 'exercise-history',
  Reset: 'exercise-reset',
  /** Of an exercise of a program: «Взять настройки из библиотеки». */
  TakeLibrary: 'exercise-take-library',
  /** «Удалить упражнение» with its sheet, or «Убрать в архив». */
  Delete: 'exercise-delete',
  DeleteSheet: 'exercise-delete-sheet',
  Archive: 'exercise-archive',
  /** Of an exercise in the archive: why it is only looked at, and the button that brings it back. */
  Archived: 'exercise-in-archive',
  Return: 'exercise-return',
  type: (type: ExerciseType): string => `exercise-type-${type}`,
  timer: (mode: SetTimerMode): string => `exercise-timer-${mode}`,
  group: (group: GroupKey): string => `exercise-group-${group}`,
} as const;

/** The testIDs of a list of exercises, of the running workout or of a program (the screenshot script too). */
export const EXERCISE_LIST_TEST_ID = {
  /** «Добавьте первое упражнение.» */
  Empty: 'exercises-empty',
  Add: 'exercises-add',
  AddSheet: 'exercises-add-sheet',
  AddSearch: 'exercises-add-search',
  NothingFound: 'exercises-add-nothing-found',
  /** «Создать «…»» under what the search found. */
  Create: 'exercises-add-create',
  FoldAll: 'exercises-add-fold-all',
  /** «⋯» of an exercise, its sheet and what is in it. */
  Menu: 'exercises-menu',
  MenuSheet: 'exercises-menu-sheet',
  Replace: 'exercises-menu-replace',
  EditInLibrary: 'exercises-menu-edit',
  Remove: 'exercises-menu-remove',
  /** «Суперсет с…» with its sheet, an exercise in it by its place in the list, and «+ Из библиотеки». */
  SupersetWith: 'exercises-menu-superset',
  SupersetLeave: 'exercises-menu-superset-leave',
  SupersetSheet: 'exercises-superset-sheet',
  partner: (place: number): string => `exercises-superset-with-${place}`,
  SupersetFromLibrary: 'exercises-superset-library',
  /** A superset by the place of its first exercise, and its rounds. */
  superset: (place: number): string => `exercises-superset-${place}`,
  SupersetHead: 'exercises-superset-head',
  /** What says that an exercise held over another one is joined with it. */
  DropTarget: 'exercises-drop-target',
  /** A part of an exercise that is not the only one with it. */
  within: (place: number, part: string): string => `${part}-of-${place}`,
  /** An exercise by its place in the list. */
  card: (place: number): string => `exercises-card-${place}`,
  /** ⠿ of it. */
  handle: (place: number): string => `exercises-handle-${place}`,
  /** A group of the sheet, and an exercise in it. */
  group: (group: GroupKey): string => `exercises-add-group-${group}`,
  offered: (id: string): string => `exercises-add-exercise-${id}`,
} as const;

/** The testIDs of «Сегодня» without a program and of the running workout (the screenshot script taps and reads them). */
export const WORKOUT_TEST_ID = {
  Start: 'workout-start',
  /** The card of the running workout on «Сегодня». */
  Running: 'workout-running',
  /** The same of a paused one, and its «Продолжить». */
  Paused: 'workout-paused',
  Resume: 'workout-resume',
  Screen: 'screen-workout',
  Clock: 'workout-clock',
  /** Under the exercises: «Завершить тренировку» with its sheet, or, with no set done, «Отменить тренировку». */
  Finish: 'workout-finish',
  FinishSheet: 'workout-finish-sheet',
  Cancel: 'workout-cancel',
  /** The open set of the open exercise, its «Готово» or «Сохранить», its
   * weight step, and the reminder of a begun one with its button. */
  Set: 'workout-set',
  Complete: 'workout-complete',
  WeightStep: 'workout-weight-step',
  /** «По таймеру | До остановки» of a set with a time. */
  TimerMode: 'workout-timer-mode',
  /** «Вместе | Отдельно» in «⋯». */
  Sides: 'workout-sides',
  /** Its «Старт» and «Стоп», and the time that runs. */
  StartTimer: 'workout-timer-start',
  StopTimer: 'workout-timer-stop',
  RunningTime: 'workout-running-time',
  Begun: 'workout-begun',
  OpenBegun: 'workout-begun-open',
  /** The bar of the rest: the name, the time, «−15 с», «+15 с» and «Начать подход». */
  Rest: 'workout-rest',
  RestOpen: 'workout-rest-open',
  RestTime: 'workout-rest-time',
  RestLess: 'workout-rest-less',
  RestMore: 'workout-rest-more',
  RestEnd: 'workout-rest-end',
  /** Why the open set waits, with «Перейти к этому упражнению» during a rest, and «К отдыху» or «К подходу». */
  Locked: 'workout-locked',
  TakeExercise: 'workout-take-exercise',
  ToTimer: 'workout-to-timer',
  /** The dots of the open exercise, each with the place of its set among all of them. */
  Dots: 'workout-dots',
  /** The foot of the open card, whose toggle spreads its sets, and the edges of the sets before the open one and after it. */
  Foot: 'workout-foot',
  PagesBefore: 'workout-pages-before',
  PagesAfter: 'workout-pages-after',
  /** «+ Разминка» beside «+ Подход». */
  AddWarmUp: 'workout-warm-up-add',
  /** The hint of more weight, «Взять 105 кг» and «✕». */
  WeightHint: 'workout-weight-hint',
  TakeWeight: 'workout-weight-hint-take',
  HideWeightHint: 'workout-weight-hint-hide',
  /** «Расч. максимум», whose action is ⓘ, and the sheet of it. */
  Maximum: 'workout-maximum',
  MaximumSheet: 'workout-maximum-sheet',
  /** «Прошлый раз» over the spread sets. */
  LastTime: 'workout-last-time',
  /** The sets of the open exercise spread out, a row each. */
  Rows: 'workout-rows',
  /** In «⋯» of an exercise: its note, and why the numbers wait. */
  MenuNote: 'workout-menu-note',
  MenuLocked: 'workout-menu-locked',
  /** «Как в прошлый раз», «Как в лучший раз»; null: «Как в программе». */
  numbers: (from: NumbersFrom | null): string => `workout-menu-numbers-${from ?? 'program'}`,
} as const;

/** The testIDs of the workout of the active program on «Сегодня» (the screenshot script taps and reads them). */
export const TODAY_TEST_ID = {
  /** «С чего начнём?», while there is no program. */
  First: 'today-first',
  Program: 'today-program',
  /** Whose workout it is and whether it is the planned one, and its name; what is shown of them is read by these. */
  Label: 'today-label',
  Name: 'today-name',
  /** A workout of the program in the strip under them, and «Вернуть» below it. */
  day: (id: string): string => `today-day-${id}`,
  Back: 'today-back',
  /** The exercises of the shown workout, or that it has none, and where the numbers are from. */
  Exercises: 'today-exercises',
  Last: 'today-last',
  Start: 'today-start',
  AddExercises: 'today-add-exercises',
} as const;

/** The testIDs of the tab «Программа» (the screenshot script taps and reads them). */
export const PROGRAM_TEST_ID = {
  /** The name of the shown program, by which «Мои программы» opens, and the field it is renamed in. */
  Name: 'program-name',
  NameField: 'program-name-field',
  /** «4 тренировки по кругу · ещё 1 программа». */
  Circle: 'program-circle',
  /** What an inactive program says of the active one, and «Сделать активной». */
  Inactive: 'program-inactive',
  MakeActive: 'program-make-active',
  AddWorkout: 'program-add-workout',
  /** A workout of it, and its ⠿. */
  workout: (id: string): string => `program-workout-${id}`,
  handle: (id: string): string => `program-handle-${id}`,
  /** «⋯» and what is in it, and the sheet of «Удалить программу». */
  Menu: 'program-menu',
  Rename: 'program-menu-rename',
  New: 'program-menu-new',
  Archive: 'program-menu-archive',
  Delete: 'program-menu-delete',
  DeleteSheet: 'program-delete-sheet',
  /** «Мои программы», a program in it, its «⋯», and «+ Новая программа». */
  List: 'programs-sheet',
  program: (id: string): string => `programs-row-${id}`,
  programMenu: (id: string): string => `programs-menu-${id}`,
  ListNew: 'programs-new',
  /** «Готовые программы»: its button there, the sheet, a chip of its levels and a program in it. */
  ListReady: 'programs-ready',
  /** «Архив · 2» there, a program in it, and its «Вернуть». */
  ListArchive: 'programs-archive',
  archived: (id: string): string => `programs-archived-${id}`,
  returnProgram: (id: string): string => `programs-return-${id}`,
  Ready: 'ready-programs-sheet',
  ReadyLevel: 'ready-programs-level',
  ready: (slug: string): string => `ready-programs-row-${slug}`,
  /** «Программы пока нет», and the two ways to one there and on «Сегодня». */
  None: 'programs-none',
  ChooseReady: 'programs-choose-ready',
  CreateFirst: 'programs-create-first',
  /** One workout: its name in the heading and the field that takes its place, «⋯», and «Начать эту тренировку». */
  WorkoutScreen: 'screen-program-workout',
  WorkoutName: 'program-title',
  WorkoutNameField: 'program-title-field',
  WorkoutMenu: 'program-one-menu',
  MakeNext: 'program-one-make-next',
  DeleteWorkout: 'program-one-delete',
  Start: 'program-one-start',
} as const;

/** The testIDs of «История» in the tab «Прогресс» (the screenshot script taps and reads them). */
export const HISTORY_TEST_ID = {
  /** «Пока нет тренировок», and in its place, or in that of the list, that the history could not be read. */
  None: 'history-none',
  NotRead: 'history-not-read',
  /** The calendar: how many workouts the month has, its name between ‹ and ›, and a day of it (YYYY-MM-DD). */
  Count: 'history-month-count',
  Month: 'history-month',
  MonthBefore: 'history-month-before',
  MonthAfter: 'history-month-after',
  ThisWeek: 'history-this-week',
  day: (localDay: string): string => `history-day-${localDay}`,
  /** The sheet of a day with several workouts, and one of them. */
  DaySheet: 'history-day-sheet',
  ofDay: (id: string): string => `history-of-day-${id}`,
  /** The period, each of its choices by its kind (Switch), and ‹ 2026 › under it. */
  Period: 'history-period',
  Year: 'history-year',
  YearBefore: 'history-year-before',
  YearAfter: 'history-year-after',
  /** «Длительность»: of how many workouts it is, the average and what is said under it, the graph (PART_TEST_ID) or why there is none. */
  Duration: 'history-duration',
  DurationCount: 'history-duration-count',
  DurationAverage: 'history-duration-average',
  DurationBefore: 'history-duration-before',
  DurationGraph: 'history-duration-graph',
  DurationNoGraph: 'history-duration-no-graph',
  /** «Все тренировки», a month in the list under it, and a workout there. */
  All: 'history-all',
  List: 'history-list',
  monthOfList: (month: string): string => `history-list-month-${month}`,
  workout: (id: string): string => `history-workout-${id}`,
  /** One workout: when it was, an exercise by its place, and under them «Продолжить», «Повторить» and «Удалить тренировку». */
  PastScreen: 'screen-past-workout',
  When: 'past-workout-when',
  exercise: (place: number): string => `past-workout-exercise-${place}`,
  /** The sets of the open one (PART_TEST_ID). */
  Sets: 'past-workout-sets',
  GoOn: 'past-workout-go-on',
  Repeat: 'past-workout-repeat',
  Delete: 'past-workout-delete',
} as const;
