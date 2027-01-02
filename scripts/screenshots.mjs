// pnpm screenshots — web previews of every tab in every theme × mode at 390×844, of the library after
// the taps and the typing that open its other states, of the programs, of the running workout and of «История» in each
// of their states and of a database that is refused; what has little room beside something else on a phone 360 wide too.
// Builds the web target (expo export -p web), serves it with a one-page fallback and captures every preview of apps/mobile/src/lib/preview
// with Playwright (decisions/platform.md). Each capture is checked right before it is written:
// the screen's own testID is on the page with text in it, and the page root says the store holds
// the theme, mode, workout, programs and history the URL asked for; the library, the form of an exercise, the programs,
// «Сегодня», «Прогресс» and the workout also show what is chosen and what the state holds, and nothing of another state
// (libraryStates, formStates, programStates, programWorkoutStates, idleStates, pausedStates, workoutStates,
// progressStates). A
// blank, wrong or default page fails the run. First it checks that the start route ("/") opens the first tab.
//
//   node scripts/screenshots.mjs [--skip-export] [--dist <dir>] [--out <dir>] [--locale ru-RU]
//                                [--tabs today,library] [--themes chalk] [--modes light] [--states menu,list]
//
// Needs a Chromium for Playwright: `npx playwright install chromium`, or point
// PLAYWRIGHT_BROWSERS_PATH at an existing one. Output goes to docs/screenshots/previews
// (ignored). The tabs, themes, modes, testIDs and the preview's query are read from their owners
// (TypeScript files without imports, loaded by Node's type stripping).
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Node loads these import-free files directly; the @setvik/shared/model barrel needs a bundler.
// eslint-disable-next-line no-restricted-imports -- see above
import {
  APP_ROUTES,
  EXERCISE_TEST_ID,
  FIRST_TAB,
  HISTORY_TEST_ID,
  LIBRARY_TEST_ID,
  LIBRARY_TEST_ID_PREFIX,
  PROGRAM_TEST_ID,
  TAB,
  TABS,
  tabScreenTestId,
  tabTestId,
  TODAY_TEST_ID,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '../packages/shared/src/model/app-routes.ts';
// eslint-disable-next-line no-restricted-imports -- see above
import {
  CARDIO_FIELD,
  EXERCISE_TYPE,
  MUSCLE_GROUP,
  NUMBERS_FROM,
  SET_TIMER_MODE,
  SIDES,
} from '../packages/shared/src/model/exercise-constants.ts';
// eslint-disable-next-line no-restricted-imports -- see above
import {
  LOCALE,
  LOCALES,
  PERIOD,
  THEME_MODE,
  THEME_NAME,
} from '../packages/shared/src/model/constants.ts';
// eslint-disable-next-line no-restricted-imports -- see above
import { ALL_LEVELS, PROGRAM_LEVEL } from '../packages/shared/src/model/program-level.ts';
import { RUNTIME_FAILED_TEST_ID } from '../apps/mobile/src/components/failure-test-ids.ts';
import { DATABASE_REFUSAL } from '../apps/mobile/src/lib/db/database-refused.ts';
import { PART_TEST_ID, TOAST_TEST_ID } from '../apps/mobile/src/components/ui/part-test-ids.ts';
import {
  PREVIEW_CATALOG,
  PREVIEW_EXERCISE,
  PREVIEW_GROUP,
  PREVIEW_HISTORY,
  PREVIEW_NAME,
  PREVIEW_PROGRAM,
  PREVIEW_PROGRAM_WORKOUT,
  PREVIEW_PROGRAMS,
  PREVIEW_READY_PROGRAM,
  PREVIEW_QUERY,
  PREVIEW_WORKOUT,
  previewSearch,
  previewSelection,
  previewStateAttribute,
} from '../apps/mobile/src/lib/preview/preview-query.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MOBILE = join(ROOT, 'apps', 'mobile');
const THEMES = Object.values(THEME_NAME);
// The system mode follows the browser; light and dark are captured explicitly.
const MODES = [THEME_MODE.Light, THEME_MODE.Dark];
const byTestId = (testId) => `[data-testid="${testId}"]`;
const tap = (testId) => (page) => page.click(byTestId(testId));
const fill = (testId, text) => (page) => page.fill(byTestId(testId), text);
const type = (text) => fill(LIBRARY_TEST_ID.Search, text);
/** A search that finds no exercise, neither of the catalog nor of the preview's user. */
const FINDS_NOTHING = 'йога';
/** Several gestures, one after another. */
const inOrder =
  (...acts) =>
  async (page) => {
    for (const act of acts) await act(page);
  };

/** Per language, a search that finds an exercise by a synonym, and that synonym in the catalog. */
const FOUND_BY_SYNONYM = {
  [LOCALE.Ru]: { query: 'становая', exercise: 'rack-pull', synonym: 'частичная становая' },
  [LOCALE.En]: { query: 'rdl', exercise: 'romanian-deadlift', synonym: 'rdl' },
  [LOCALE.Pl]: { query: 'rdl', exercise: 'romanian-deadlift', synonym: 'rdl' },
};

/** Per language, the catalog's names of the exercises of PREVIEW_CATALOG. */
const CATALOG_NAME = {
  [LOCALE.Ru]: {
    edited: 'Жим штанги лёжа',
    untouched: 'Становая тяга',
    squat: 'Приседания со штангой',
  },
  [LOCALE.En]: {
    edited: 'Barbell bench press',
    untouched: 'Deadlift',
    squat: 'Barbell back squat',
  },
  [LOCALE.Pl]: {
    edited: 'Wyciskanie sztangi leżąc',
    untouched: 'Martwy ciąg',
    squat: 'Przysiad ze sztangą',
  },
};

const { Type, Group, Exercise } = LIBRARY_TEST_ID_PREFIX;
const { type: typeId, group: groupId, exercise: exerciseId } = LIBRARY_TEST_ID;

/** The form of the exercise of the catalog the preview's user edited. */
const openEdited = inOrder(
  tap(groupId(MUSCLE_GROUP.Chest)),
  tap(exerciseId(PREVIEW_CATALOG.Edited)),
);

/** The form of the user's own exercise of a group. */
const openOwn = inOrder(
  tap(groupId(MUSCLE_GROUP.UpperBack)),
  tap(exerciseId(PREVIEW_EXERCISE.InGroup)),
);
/** The form of an exercise as the catalog has it. */
const openUntouched = inOrder(
  tap(groupId(MUSCLE_GROUP.Hamstrings)),
  tap(exerciseId(PREVIEW_CATALOG.Untouched)),
);

const GROUP_MENU = PART_TEST_ID.menu(LIBRARY_TEST_ID.GroupScreen);
const LIBRARY_MENU = PART_TEST_ID.menu(tabScreenTestId(TAB.Library));
/** An own group, what is asked before it goes to the archive, and the archive. */
const openGroupMenu = inOrder(tap(groupId(PREVIEW_GROUP.Own)), tap(GROUP_MENU));
const openArchiveSheet = inOrder(openGroupMenu, tap(LIBRARY_TEST_ID.ToArchive));
const openArchive = inOrder(tap(LIBRARY_MENU), tap(LIBRARY_TEST_ID.OpenArchive));
/** A group and an exercise in it, both from the archive. */
const openArchivedGroup = inOrder(
  openArchive,
  tap(LIBRARY_TEST_ID.archivedGroup(PREVIEW_GROUP.Archived)),
);
const openArchived = inOrder(openArchive, tap(exerciseId(PREVIEW_CATALOG.Archived)));
const openOrder = inOrder(tap(LIBRARY_MENU), tap(LIBRARY_TEST_ID.OpenOrder));
const middleOf = async (page, testId) => {
  const { x, y, width, height } = await page.locator(byTestId(testId)).boundingBox();
  return [x + width / 2, y + height / 2];
};
/** Holds the element nearly over another one, whose place it takes, and does not let go. */
const holdOver = (testId, otherId) => async (page) => {
  await page.waitForTimeout(SETTLE_MS);
  // A mouse selects text where a finger does not.
  await page.addStyleTag({ content: '* { user-select: none !important; }' });
  const [x, y] = await middleOf(page, otherId);
  await page.mouse.move(...(await middleOf(page, testId)));
  await page.mouse.down();
  await page.mouse.move(x + 14, y + 22, { steps: 5 });
};
/** Two taps this far apart are not one, tapped twice. */
const apart = (page) => page.waitForTimeout(APART_MS);

/**
 * The states of the library: the name of the capture, what the user does, and what tells the state from
 * the others: the testID of what is chosen (absent: there is no such choice), the elements that show
 * text (`text`, a pattern: this one too), and the beginnings of testIDs nothing on the page has.
 */
const libraryStates = (
  { query, exercise, synonym },
  { edited: catalogName, untouched: untouchedName },
) => [
  {
    state: null,
    chosen: typeId(null),
    shows: [groupId(MUSCLE_GROUP.Biceps), LIBRARY_TEST_ID.WithoutGroup],
    hides: [Exercise],
  },
  {
    // An own group with an exercise and an empty one after the muscle groups; none of the archive.
    state: 'own-groups',
    chosen: typeId(null),
    shows: [groupId(PREVIEW_GROUP.Own), groupId(PREVIEW_GROUP.Empty), LIBRARY_TEST_ID.NewGroup],
    hides: [Exercise, groupId(PREVIEW_GROUP.Archived)],
    scrollTo: LIBRARY_TEST_ID.WithoutGroup,
  },
  {
    // The order of the groups, and the archive with a group and an exercise in it.
    state: 'menu',
    act: tap(LIBRARY_MENU),
    shows: [LIBRARY_TEST_ID.Menu],
    text: /^\S.*\n+\S.*\n+2$/,
    hides: [LIBRARY_TEST_ID.Rename, LIBRARY_TEST_ID.ToArchive],
  },
  {
    state: 'order',
    act: openOrder,
    shows: [LIBRARY_TEST_ID.OrderScreen, groupId(PREVIEW_GROUP.Own), groupId(PREVIEW_GROUP.Empty)],
    hides: [Type, LIBRARY_TEST_ID.Search, LIBRARY_TEST_ID.NewGroup, LIBRARY_TEST_ID.WithoutGroup],
  },
  {
    // A tile is lifted, and the others made room for it.
    state: 'order-lifted',
    act: inOrder(openOrder, holdOver(groupId(MUSCLE_GROUP.Chest), groupId(MUSCLE_GROUP.Biceps))),
    chosen: groupId(MUSCLE_GROUP.Chest),
    shows: [LIBRARY_TEST_ID.OrderScreen],
    hides: [Type, LIBRARY_TEST_ID.NewGroup],
  },
  {
    state: 'group-menu',
    act: openGroupMenu,
    shows: [LIBRARY_TEST_ID.Rename, LIBRARY_TEST_ID.ToArchive],
    hides: [LIBRARY_TEST_ID.OpenOrder, LIBRARY_TEST_ID.OpenArchive, LIBRARY_TEST_ID.GroupSheet],
  },
  {
    // The name is not typed yet: its example is in the field.
    state: 'group-new',
    act: tap(LIBRARY_TEST_ID.NewGroup),
    shows: [LIBRARY_TEST_ID.GroupSheet],
    hides: [LIBRARY_TEST_ID.GroupScreen, LIBRARY_TEST_ID.Menu],
  },
  {
    state: 'group-rename',
    act: inOrder(openGroupMenu, tap(LIBRARY_TEST_ID.Rename)),
    shows: [LIBRARY_TEST_ID.GroupScreen, LIBRARY_TEST_ID.GroupSheet],
    hides: [LIBRARY_TEST_ID.Menu, LIBRARY_TEST_ID.ArchiveSheet],
  },
  {
    state: 'group-archive-sheet',
    act: openArchiveSheet,
    shows: [LIBRARY_TEST_ID.ArchiveSheet],
    text: PREVIEW_NAME.OwnGroup,
    hides: [LIBRARY_TEST_ID.Menu, TOAST_TEST_ID],
  },
  {
    state: 'group-archived',
    act: inOrder(openArchiveSheet, tap(PART_TEST_ID.action(LIBRARY_TEST_ID.ArchiveSheet))),
    chosen: typeId(null),
    shows: [TOAST_TEST_ID],
    text: PREVIEW_NAME.OwnGroup,
    hides: [groupId(PREVIEW_GROUP.Own), LIBRARY_TEST_ID.GroupScreen, LIBRARY_TEST_ID.ArchiveSheet],
    scrollTo: LIBRARY_TEST_ID.WithoutGroup,
  },
  {
    state: 'archive',
    act: openArchive,
    shows: [
      LIBRARY_TEST_ID.archivedGroup(PREVIEW_GROUP.Archived),
      exerciseId(PREVIEW_CATALOG.Archived),
    ],
    hides: [LIBRARY_TEST_ID.ArchiveEmpty, exerciseId(PREVIEW_EXERCISE.InArchivedGroup)],
  },
  {
    state: 'archive-empty',
    act: inOrder(
      openArchive,
      tap(LIBRARY_TEST_ID.returnGroup(PREVIEW_GROUP.Archived)),
      apart,
      tap(LIBRARY_TEST_ID.returnExercise(PREVIEW_CATALOG.Archived)),
    ),
    shows: [LIBRARY_TEST_ID.ArchiveEmpty],
    hides: [Exercise],
  },
  {
    state: 'archived-group',
    act: openArchivedGroup,
    shows: [
      LIBRARY_TEST_ID.GroupArchived,
      LIBRARY_TEST_ID.ReturnGroup,
      exerciseId(PREVIEW_EXERCISE.InArchivedGroup),
    ],
    hides: [GROUP_MENU, PART_TEST_ID.action(LIBRARY_TEST_ID.GroupScreen)],
  },
  {
    state: 'bodyweight',
    act: tap(typeId(EXERCISE_TYPE.Bodyweight)),
    chosen: typeId(EXERCISE_TYPE.Bodyweight),
    shows: [groupId(MUSCLE_GROUP.Chest)],
    // No exercise for the biceps, and none without a group, is done with the body's own weight.
    hides: [Exercise, groupId(MUSCLE_GROUP.Biceps), LIBRARY_TEST_ID.WithoutGroup],
  },
  {
    state: 'cardio',
    act: tap(typeId(EXERCISE_TYPE.Cardio)),
    chosen: typeId(EXERCISE_TYPE.Cardio),
    shows: [exerciseId('running')],
    hides: [Group],
  },
  {
    state: 'search',
    act: type(query),
    shows: [exerciseId(exercise)],
    text: synonym,
    hides: [Type, Group, LIBRARY_TEST_ID.NothingFound],
  },
  {
    // The name of the catalog stands under the user's.
    state: 'search-catalog-name',
    act: type(catalogName),
    shows: [exerciseId(PREVIEW_CATALOG.Edited)],
    text: new RegExp(`^.+\\n+${catalogName}$`),
    hides: [Type, Group, LIBRARY_TEST_ID.NothingFound],
  },
  {
    // The row has the name of the catalog again, and the toast says it.
    state: 'catalog-reset',
    act: inOrder(openEdited, tap(EXERCISE_TEST_ID.Reset)),
    chosen: typeId(null),
    shows: [LIBRARY_TEST_ID.GroupScreen, exerciseId(PREVIEW_CATALOG.Edited), TOAST_TEST_ID],
    text: catalogName,
    hides: [Group, EXERCISE_TEST_ID.Screen],
  },
  {
    // The group is without the exercise, and the toast names it.
    state: 'exercise-deleted',
    act: inOrder(
      openOwn,
      tap(EXERCISE_TEST_ID.Delete),
      tap(PART_TEST_ID.action(EXERCISE_TEST_ID.DeleteSheet)),
    ),
    chosen: typeId(null),
    shows: [TOAST_TEST_ID],
    text: PREVIEW_NAME.InGroup,
    hides: [Group, exerciseId(PREVIEW_EXERCISE.InGroup), EXERCISE_TEST_ID.Screen],
  },
  {
    state: 'exercise-archived',
    act: inOrder(openUntouched, tap(EXERCISE_TEST_ID.Archive)),
    chosen: typeId(null),
    shows: [TOAST_TEST_ID],
    text: untouchedName,
    hides: [Group, exerciseId(PREVIEW_CATALOG.Untouched), EXERCISE_TEST_ID.Screen],
  },
  {
    state: 'nothing-found',
    act: type(FINDS_NOTHING),
    shows: [LIBRARY_TEST_ID.NothingFound, LIBRARY_TEST_ID.Create],
    hides: [Type, Group, Exercise],
  },
  {
    state: 'group',
    act: tap(groupId(MUSCLE_GROUP.Shoulders)),
    chosen: typeId(null),
    shows: [LIBRARY_TEST_ID.GroupScreen, exerciseId('arnold-press')],
    hides: [Group],
  },
  {
    // Its form is saved: the list of cardio opens with the row marked, which says its name twice.
    state: 'cardio-saved',
    act: inOrder(
      tap(typeId(EXERCISE_TYPE.Cardio)),
      tap(exerciseId(PREVIEW_EXERCISE.Cardio)),
      tap(EXERCISE_TEST_ID.Save),
    ),
    shows: [exerciseId(PREVIEW_EXERCISE.Cardio)],
    text: /^(.+)\s+\1$/,
    hides: [Group, Type],
  },
  {
    state: 'without-group',
    act: tap(LIBRARY_TEST_ID.WithoutGroup),
    shows: [LIBRARY_TEST_ID.GroupScreen, exerciseId(PREVIEW_EXERCISE.WithoutGroup)],
    hides: [Group, Type],
  },
];

const {
  Sets,
  Units,
  Fields,
  WeightStep,
  Equipment,
  Note,
  Reset,
  type: formTypeId,
  timer: timerId,
} = EXERCISE_TEST_ID;
/** How the testIDs of every timer card and of every muscle group of the form begin. */
const TIMER = timerId('');
const TIMER_PLANNED = timerId(SET_TIMER_MODE.Planned);
const FORM_GROUP = EXERCISE_TEST_ID.group('');
/** The user's own choice of an open fold; a folded one has none. */
const ownOf = (fold) => `${fold}-own`;

/** The name of an exercise the library has not. */
const NEW_NAME = 'Жим в Смите';
/** The form of a new exercise, opened from the group «Плечи»; its name is typed. */
const openForm = inOrder(
  tap(groupId(MUSCLE_GROUP.Shoulders)),
  tap(PART_TEST_ID.action(LIBRARY_TEST_ID.GroupScreen)),
  fill(EXERCISE_TEST_ID.Name, NEW_NAME),
);

/** The same form of cardio, after a tap on each of `fields`; a new one has the distance and the time. */
const openCardioForm = (...fields) =>
  inOrder(
    openForm,
    tap(formTypeId(EXERCISE_TYPE.Cardio)),
    ...fields.map((field) => tap(`${Fields}-${field}`)),
  );

/** The states of the form of an exercise, as `libraryStates`; `scrollTo` is brought into view. */
const formStates = [
  {
    // «История и прогресс» with the number of finished workouts.
    state: 'form-history',
    workout: PREVIEW_WORKOUT.Past,
    act: openUntouched,
    shows: [EXERCISE_TEST_ID.History],
    text: /· 3 /,
    inactive: EXERCISE_TEST_ID.History,
    hides: [Reset],
    scrollTo: EXERCISE_TEST_ID.Archive,
  },
  {
    // Without one it has no number.
    state: 'form-history-none',
    act: openUntouched,
    shows: [EXERCISE_TEST_ID.History],
    text: /^\D+$/,
    inactive: EXERCISE_TEST_ID.History,
    hides: [Reset],
    scrollTo: EXERCISE_TEST_ID.Archive,
  },
  {
    state: 'form',
    act: inOrder(openForm, tap(PART_TEST_ID.add(Sets))),
    chosen: formTypeId(EXERCISE_TYPE.WeightReps),
    shows: [
      PART_TEST_ID.row(Sets, 0),
      PART_TEST_ID.delete(PART_TEST_ID.open(Sets)),
      WeightStep,
      Equipment,
    ],
    hides: [ownOf(WeightStep), ownOf(Equipment), LIBRARY_TEST_ID.Lookalike],
  },
  {
    // «е» for «ё» and one letter wrong.
    state: 'form-lookalike',
    act: inOrder(openForm, fill(EXERCISE_TEST_ID.Name, 'Жим лежа с паузай')),
    chosen: formTypeId(EXERCISE_TYPE.WeightReps),
    shows: [LIBRARY_TEST_ID.Lookalike],
    text: PREVIEW_NAME.Edited,
    hides: [EXERCISE_TEST_ID.Delete, EXERCISE_TEST_ID.Archive],
  },
  {
    // Opened from an own group, which is chosen.
    state: 'form-own-group',
    act: inOrder(
      tap(groupId(PREVIEW_GROUP.Own)),
      tap(PART_TEST_ID.action(LIBRARY_TEST_ID.GroupScreen)),
    ),
    chosen: EXERCISE_TEST_ID.group(PREVIEW_GROUP.Own),
    shows: [EXERCISE_TEST_ID.group(PREVIEW_GROUP.Own)],
    hides: [EXERCISE_TEST_ID.group(PREVIEW_GROUP.Archived)],
    scrollTo: EXERCISE_TEST_ID.group(PREVIEW_GROUP.Own),
  },
  {
    // In the archive by itself.
    state: 'form-archived',
    act: openArchived,
    chosen: formTypeId(EXERCISE_TYPE.WeightReps),
    shows: [EXERCISE_TEST_ID.Archived, EXERCISE_TEST_ID.Return],
    hides: [EXERCISE_TEST_ID.Save, EXERCISE_TEST_ID.Archive, PART_TEST_ID.add(Sets)],
  },
  {
    state: 'form-group-archived',
    act: inOrder(openArchivedGroup, tap(exerciseId(PREVIEW_EXERCISE.InArchivedGroup))),
    chosen: formTypeId(EXERCISE_TYPE.WeightReps),
    shows: [EXERCISE_TEST_ID.Archived],
    text: PREVIEW_NAME.ArchivedGroup,
    hides: [EXERCISE_TEST_ID.Save, EXERCISE_TEST_ID.Delete, PART_TEST_ID.add(Sets)],
  },
  {
    state: 'form-bodyweight',
    act: inOrder(openForm, tap(formTypeId(EXERCISE_TYPE.Bodyweight))),
    chosen: formTypeId(EXERCISE_TYPE.Bodyweight),
    shows: [Units, `${Sets}-open-weight`, WeightStep],
    hides: [Equipment],
  },
  {
    state: 'form-time',
    act: inOrder(openForm, tap(formTypeId(EXERCISE_TYPE.Time))),
    chosen: formTypeId(EXERCISE_TYPE.Time),
    shows: [`${Sets}-open-timeSec`],
    hides: [Units, WeightStep, Equipment],
  },
  {
    state: 'form-timer',
    act: inOrder(
      openForm,
      tap(formTypeId(EXERCISE_TYPE.Time)),
      fill(`${Sets}-open-timeSec-field`, '1:30'),
      tap(timerId(SET_TIMER_MODE.UntilStopped)),
    ),
    chosen: timerId(SET_TIMER_MODE.UntilStopped),
    // The time of the first set and 36 seconds more.
    shows: [timerId(SET_TIMER_MODE.UntilStopped)],
    text: /2:06/,
    hides: [Units, WeightStep, Equipment],
    scrollTo: Note,
  },
  {
    state: 'form-cardio',
    act: openCardioForm(),
    chosen: formTypeId(EXERCISE_TYPE.Cardio),
    shows: [Units, `${Sets}-open-distance`, `${Sets}-open-timeSec`, TIMER_PLANNED],
    hides: [`${Sets}-open-reps`, WeightStep, Equipment, FORM_GROUP],
  },
  {
    state: 'form-cardio-time-reps',
    act: openCardioForm(CARDIO_FIELD.Reps, CARDIO_FIELD.Distance),
    chosen: TIMER_PLANNED,
    shows: [`${Sets}-open-timeSec`, `${Sets}-open-reps`],
    hides: [Units, `${Sets}-open-distance`, FORM_GROUP],
    scrollTo: Note,
  },
  {
    state: 'form-cardio-distance',
    act: openCardioForm(CARDIO_FIELD.Time),
    chosen: formTypeId(EXERCISE_TYPE.Cardio),
    shows: [Units, `${Sets}-open-distance`],
    hides: [`${Sets}-open-timeSec`, `${Sets}-open-reps`, TIMER, FORM_GROUP],
  },
  {
    state: 'form-weight-step',
    act: inOrder(openForm, tap(PART_TEST_ID.toggle(WeightStep))),
    shows: [ownOf(WeightStep)],
    hides: [ownOf(Equipment)],
    scrollTo: Equipment,
  },
  {
    // «Отдельно» was chosen, and the row is open again.
    state: 'form-sides',
    act: inOrder(
      openForm,
      tap(PART_TEST_ID.toggle(EXERCISE_TEST_ID.Sides)),
      tap(`${EXERCISE_TEST_ID.Sides}-${SIDES.Apart}`),
      apart,
      tap(PART_TEST_ID.toggle(EXERCISE_TEST_ID.Sides)),
    ),
    chosen: `${EXERCISE_TEST_ID.Sides}-${SIDES.Apart}`,
    shows: [`${EXERCISE_TEST_ID.Sides}-${SIDES.Together}`],
    hides: [ownOf(WeightStep), ownOf(Equipment)],
    scrollTo: Equipment,
  },
  {
    state: 'form-equipment',
    act: inOrder(openForm, tap(PART_TEST_ID.toggle(Equipment))),
    shows: [ownOf(Equipment)],
    hides: [ownOf(WeightStep)],
    scrollTo: Note,
  },
  {
    state: 'form-own',
    act: openOwn,
    chosen: EXERCISE_TEST_ID.group(MUSCLE_GROUP.UpperBack),
    // Three stored sets: the first is open.
    shows: [PART_TEST_ID.row(Sets, 1), PART_TEST_ID.row(Sets, 2), Equipment],
    hides: [PART_TEST_ID.row(Sets, 0), ownOf(Equipment), Reset],
  },
  {
    state: 'form-own-delete',
    act: openOwn,
    shows: [EXERCISE_TEST_ID.Delete],
    hides: [EXERCISE_TEST_ID.Archive, Reset, EXERCISE_TEST_ID.DeleteSheet],
    scrollTo: EXERCISE_TEST_ID.Delete,
  },
  {
    state: 'form-own-delete-sheet',
    act: inOrder(openOwn, tap(EXERCISE_TEST_ID.Delete)),
    shows: [EXERCISE_TEST_ID.DeleteSheet],
    text: PREVIEW_NAME.InGroup,
    hides: [EXERCISE_TEST_ID.Archive, TOAST_TEST_ID],
  },
  {
    // The exercise is in the running workout, two of its sets done.
    state: 'form-own-delete-sheet-workout',
    workout: PREVIEW_WORKOUT.Own,
    act: inOrder(openOwn, tap(EXERCISE_TEST_ID.Delete)),
    shows: [EXERCISE_TEST_ID.DeleteSheet],
    text: /\b2\b/,
    hides: [EXERCISE_TEST_ID.Archive, TOAST_TEST_ID],
  },
  {
    // One empty set, and what the catalog says.
    state: 'form-catalog',
    act: openUntouched,
    chosen: EXERCISE_TEST_ID.group(MUSCLE_GROUP.Hamstrings),
    shows: [PART_TEST_ID.open(Sets), Equipment],
    hides: [PART_TEST_ID.row(Sets, 1), Reset],
  },
  {
    state: 'form-catalog-archive',
    act: openUntouched,
    shows: [EXERCISE_TEST_ID.Archive],
    hides: [EXERCISE_TEST_ID.Delete, Reset],
    scrollTo: EXERCISE_TEST_ID.Archive,
  },
  {
    state: 'form-catalog-edited',
    act: openEdited,
    chosen: EXERCISE_TEST_ID.group(MUSCLE_GROUP.Chest),
    shows: [PART_TEST_ID.row(Sets, 1), Reset],
    hides: [PART_TEST_ID.row(Sets, 2)],
    scrollTo: Reset,
  },
];

const openSheet = tap(EXERCISE_LIST_TEST_ID.Add);
/** The form of a new exercise, opened from the search of that sheet with the text as its name. */
const openWorkoutForm = inOrder(
  openSheet,
  fill(EXERCISE_LIST_TEST_ID.AddSearch, NEW_NAME),
  tap(EXERCISE_LIST_TEST_ID.Create),
);
/** The numbers of the open set. */
const WEIGHT_FIELD = `${WORKOUT_TEST_ID.Set}-weight`;
const TIME_FIELD = `${WORKOUT_TEST_ID.Set}-timeSec`;
/** «Повторы» of the open set; with the sides apart «Левая» and «Правая» stand in its place. */
const ONE_NUMBER = `${WORKOUT_TEST_ID.Set}-reps-field`;
const [LEFT_FIELD, RIGHT_FIELD] = ['repsLeft', 'repsRight'].map(
  (field) => `${WORKOUT_TEST_ID.Set}-${field}-field`,
);
/** The dot of the first set of the open exercise. */
const FIRST_DOT = PART_TEST_ID.row(WORKOUT_TEST_ID.Dots, 0);
/** What only an open set of several, the first, a middle or the last, has around it. */
const { PagesBefore, PagesAfter, Foot, Maximum, MaximumSheet, Rows, Complete, Begun, TimerMode } =
  WORKOUT_TEST_ID;
/** The arrow ▾ at the foot of the stack. */
const SPREAD = PART_TEST_ID.toggle(Foot);
/** Of a set that is timed. */
const { StartTimer, StopTimer, RunningTime } = WORKOUT_TEST_ID;
/** Of the bar of the rest, and of what waits for a timer. */
const { RestOpen, RestTime, RestLess, RestMore, RestEnd, Locked, ToTimer } = WORKOUT_TEST_ID;
const { TakeExercise, AddWarmUp } = WORKOUT_TEST_ID;
/** «⋯» of the open exercise. */
const { MenuNote, MenuLocked, numbers } = WORKOUT_TEST_ID;
const { MenuSheet, Replace, EditInLibrary, Remove } = EXERCISE_LIST_TEST_ID;
/** Of a superset. */
const { SupersetHead, partner, card } = EXERCISE_LIST_TEST_ID;
const openMenu = tap(EXERCISE_LIST_TEST_ID.Menu);
const INACTIVE = '[aria-disabled="true"]';

const PROGRAM_MENU = PART_TEST_ID.menu(tabScreenTestId(TAB.Program));
const { Name: ProgramName, NameField, Inactive, MakeActive } = PROGRAM_TEST_ID;
const { First, Next, Third } = PREVIEW_PROGRAM_WORKOUT;
const programWorkout = PROGRAM_TEST_ID.workout;
const openProgramMenu = tap(PROGRAM_MENU);
const openPrograms = tap(ProgramName);
const openOther = inOrder(openPrograms, apart, tap(PROGRAM_TEST_ID.program(PREVIEW_PROGRAM.Other)));
const askToDelete = inOrder(openProgramMenu, apart, tap(PROGRAM_TEST_ID.Delete));

const { ChooseReady, CreateFirst } = PROGRAM_TEST_ID;
const readyLevel = (level) => `${PROGRAM_TEST_ID.ReadyLevel}-${level}`;
/** «Готовые программы» as it opens: all of them, whichever way led to it. */
const allReady = {
  shows: [PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Beginner)],
  exists: [PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Other)],
  chosen: readyLevel(ALL_LEVELS),
  hides: [PROGRAM_TEST_ID.List, TOAST_TEST_ID],
};
const openReady = inOrder(openPrograms, apart, tap(PROGRAM_TEST_ID.ListReady));

const archivedProgram = PROGRAM_TEST_ID.archived(PREVIEW_PROGRAM.Archived);
const returnProgram = PROGRAM_TEST_ID.returnProgram(PREVIEW_PROGRAM.Archived);
const openProgramArchive = inOrder(openPrograms, apart, tap(PROGRAM_TEST_ID.ListArchive));

/** The tab «Программа» in each of its states; `programs` are those the preview opens with. */
const programStates = [
  {
    // The second workout is the next one, and the last one is empty.
    state: null,
    shows: [ProgramName, PROGRAM_TEST_ID.Circle, programWorkout(First), programWorkout(Third)],
    exists: [PROGRAM_TEST_ID.handle(Next), PROGRAM_MENU],
    hides: [Inactive, NameField, PROGRAM_TEST_ID.None],
  },
  {
    state: 'none',
    programs: PREVIEW_PROGRAMS.None,
    shows: [PROGRAM_TEST_ID.None, ChooseReady, CreateFirst],
    hides: [PROGRAM_MENU, ProgramName],
  },
  {
    state: 'none-ready',
    programs: PREVIEW_PROGRAMS.None,
    act: tap(ChooseReady),
    ...allReady,
  },
  {
    // The program that was taken is shown, active, with an «Отменить».
    state: 'none-taken',
    programs: PREVIEW_PROGRAMS.None,
    act: inOrder(
      tap(ChooseReady),
      apart,
      tap(PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Beginner)),
    ),
    shows: [ProgramName, PROGRAM_TEST_ID.Circle, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [PROGRAM_TEST_ID.Ready, PROGRAM_TEST_ID.None, Inactive],
  },
  {
    // The first one is made, active, with its name in a field and one workout.
    state: 'first-made',
    programs: PREVIEW_PROGRAMS.None,
    act: tap(CreateFirst),
    shows: [PROGRAM_TEST_ID.Circle],
    exists: [NameField, PROGRAM_TEST_ID.AddWorkout],
    hides: [PROGRAM_TEST_ID.None, Inactive, TOAST_TEST_ID],
  },
  {
    state: 'menu',
    act: openProgramMenu,
    shows: [
      PROGRAM_TEST_ID.Rename,
      PROGRAM_TEST_ID.New,
      PROGRAM_TEST_ID.Archive,
      PROGRAM_TEST_ID.Delete,
    ],
    hides: [PROGRAM_TEST_ID.List],
  },
  {
    // The only program is neither archived nor deleted.
    state: 'menu-only',
    programs: PREVIEW_PROGRAMS.None,
    act: inOrder(tap(CreateFirst), apart, openProgramMenu),
    shows: [PROGRAM_TEST_ID.Rename, PROGRAM_TEST_ID.New],
    hides: [PROGRAM_TEST_ID.Archive, PROGRAM_TEST_ID.Delete, NameField],
  },
  {
    state: 'list',
    act: openPrograms,
    shows: [
      PROGRAM_TEST_ID.program(PREVIEW_PROGRAM.Active),
      PROGRAM_TEST_ID.program(PREVIEW_PROGRAM.Other),
      PROGRAM_TEST_ID.ListNew,
      PROGRAM_TEST_ID.ListReady,
    ],
    // Nothing is in the archive.
    hides: [PROGRAM_TEST_ID.Menu, PROGRAM_TEST_ID.ListArchive],
  },
  {
    // The one of the row, which is not active, under its menu.
    state: 'list-row-menu',
    act: inOrder(openPrograms, apart, tap(PROGRAM_TEST_ID.programMenu(PREVIEW_PROGRAM.Other))),
    shows: [PROGRAM_TEST_ID.Menu, PROGRAM_TEST_ID.Archive, Inactive],
    hides: [PROGRAM_TEST_ID.List],
  },
  {
    state: 'archived',
    act: inOrder(openProgramMenu, apart, tap(PROGRAM_TEST_ID.Archive)),
    shows: [ProgramName, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [programWorkout(First), Inactive, PROGRAM_TEST_ID.Menu],
  },
  ...[
    {
      state: 'list-archive',
      act: openPrograms,
      shows: [PROGRAM_TEST_ID.ListArchive],
      text: /2/,
      hides: [archivedProgram, TOAST_TEST_ID],
    },
    {
      state: 'list-archive-open',
      act: openProgramArchive,
      shows: [archivedProgram, returnProgram],
      hides: [TOAST_TEST_ID],
    },
    {
      // The sheet stays, and the message stands over it.
      state: 'list-returned',
      act: inOrder(openProgramArchive, apart, tap(returnProgram)),
      shows: [
        PROGRAM_TEST_ID.program(PREVIEW_PROGRAM.Archived),
        PART_TEST_ID.action(TOAST_TEST_ID),
      ],
      hides: [archivedProgram],
    },
    {
      // «Отменить» there takes the tap.
      state: 'list-return-undone',
      act: inOrder(
        openProgramArchive,
        apart,
        tap(returnProgram),
        apart,
        tap(PART_TEST_ID.action(TOAST_TEST_ID)),
      ),
      shows: [archivedProgram, returnProgram],
      hides: [PROGRAM_TEST_ID.program(PREVIEW_PROGRAM.Archived), TOAST_TEST_ID],
    },
  ].map((state) => ({ ...state, programs: PREVIEW_PROGRAMS.Archived, isNarrowToo: true })),
  { state: 'ready', isNarrowToo: true, act: openReady, ...allReady },
  {
    state: 'ready-level',
    act: inOrder(openReady, apart, tap(readyLevel(PROGRAM_LEVEL.Intermediate))),
    shows: [PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Other)],
    chosen: readyLevel(PROGRAM_LEVEL.Intermediate),
    hides: [PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Beginner)],
  },
  {
    state: 'inactive',
    act: openOther,
    shows: [Inactive, MakeActive, ProgramName],
    hides: [PROGRAM_TEST_ID.List, programWorkout(First), TOAST_TEST_ID],
  },
  {
    state: 'made-active',
    act: inOrder(openOther, apart, tap(MakeActive)),
    shows: [ProgramName, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [Inactive, programWorkout(First)],
  },
  {
    state: 'rename',
    act: inOrder(openProgramMenu, apart, tap(PROGRAM_TEST_ID.Rename)),
    shows: [programWorkout(Next)],
    exists: [NameField],
    hides: [PROGRAM_TEST_ID.Menu],
  },
  {
    // One workout, and two other programs.
    state: 'new',
    act: inOrder(openPrograms, apart, tap(PROGRAM_TEST_ID.ListNew)),
    shows: [PROGRAM_TEST_ID.Circle],
    text: /^1\D+2\D+$/,
    exists: [NameField],
    hides: [PROGRAM_TEST_ID.List, programWorkout(First), Inactive],
  },
  {
    // What it opens with, then the one that becomes active.
    state: 'delete-sheet',
    act: askToDelete,
    shows: [PROGRAM_TEST_ID.DeleteSheet],
    text: /4/,
    hides: [PROGRAM_TEST_ID.Menu, TOAST_TEST_ID],
  },
  {
    state: 'delete-sheet-inactive',
    act: inOrder(openOther, apart, askToDelete),
    shows: [PROGRAM_TEST_ID.DeleteSheet],
    text: /2/,
    hides: [PROGRAM_TEST_ID.Menu, TOAST_TEST_ID],
  },
  {
    state: 'deleted',
    act: inOrder(askToDelete, apart, tap(PART_TEST_ID.action(PROGRAM_TEST_ID.DeleteSheet))),
    shows: [ProgramName, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [programWorkout(First), Inactive, PROGRAM_TEST_ID.DeleteSheet],
  },
  {
    state: 'workout-added',
    // The new one opened, and this is the way back from it.
    act: inOrder(
      tap(PROGRAM_TEST_ID.AddWorkout),
      apart,
      tap(PART_TEST_ID.back(PROGRAM_TEST_ID.WorkoutScreen)),
    ),
    shows: [PROGRAM_TEST_ID.Circle],
    text: /5/,
    hides: [TOAST_TEST_ID],
    scrollTo: PROGRAM_TEST_ID.AddWorkout,
  },
  {
    // A workout is lifted, and the others made room for it.
    state: 'workout-lifted',
    act: holdOver(PROGRAM_TEST_ID.handle(First), PROGRAM_TEST_ID.handle(Third)),
    shows: [programWorkout(First), programWorkout(Next)],
    hides: [TOAST_TEST_ID],
  },
  ...[
    { state: 'longest-names', shows: [ProgramName, programWorkout(Next)] },
    { state: 'longest-names-inactive', act: openOther, shows: [Inactive, MakeActive] },
    { state: 'longest-names-list', act: openPrograms, shows: [PROGRAM_TEST_ID.List] },
    {
      state: 'longest-names-list-archive',
      act: openProgramArchive,
      shows: [archivedProgram, returnProgram],
      scrollTo: returnProgram,
    },
    {
      state: 'longest-names-archived',
      act: inOrder(openProgramMenu, apart, tap(PROGRAM_TEST_ID.Archive)),
      shows: [TOAST_TEST_ID, PART_TEST_ID.action(TOAST_TEST_ID)],
    },
    {
      state: 'longest-names-rename',
      act: inOrder(openProgramMenu, apart, tap(PROGRAM_TEST_ID.Rename)),
      shows: [PROGRAM_TEST_ID.Circle],
      exists: [NameField],
    },
    { state: 'longest-names-menu', act: openProgramMenu, shows: [PROGRAM_TEST_ID.Menu] },
    { state: 'longest-names-delete', act: askToDelete, shows: [PROGRAM_TEST_ID.DeleteSheet] },
    {
      state: 'longest-names-deleted',
      act: inOrder(askToDelete, apart, tap(PART_TEST_ID.action(PROGRAM_TEST_ID.DeleteSheet))),
      shows: [TOAST_TEST_ID, PART_TEST_ID.action(TOAST_TEST_ID)],
    },
  ].map((state) => ({
    ...state,
    programs: PREVIEW_PROGRAMS.LongestNames,
    isNarrowToo: true,
    hides: [PROGRAM_TEST_ID.None],
  })),
];

/** The screen of one workout of a program in each of its states; it opens with the first of the active one. */
const LIST = EXERCISE_LIST_TEST_ID;
const { WorkoutScreen, WorkoutName, WorkoutNameField, MakeNext, DeleteWorkout, Start } =
  PROGRAM_TEST_ID;
const WORKOUT_MENU = PART_TEST_ID.menu(WorkoutScreen);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
/** «⋯» of the exercise at this place, and one of its lines. */
const openLine = (place, ...lines) =>
  inOrder(tap(LIST.within(place, LIST.Menu)), ...lines.flatMap((line) => [apart, tap(line)]));
/** What an exercise has of its own in the workout (requirements 6.3): the one at this place. */
const { TakeLibrary, Save: SaveForm, Screen: Form, Name: FormName } = EXERCISE_TEST_ID;
const openSettings = (place, ...taps) =>
  inOrder(tap(LIST.card(place)), ...taps.flatMap((testId) => [apart, tap(testId)]));
/** What the form of the library has and that of a program does not. */
const LIBRARY_ONLY = [formTypeId(''), FORM_GROUP, Fields, Note, Reset, EXERCISE_TEST_ID.History];
/** The form of a new exercise, from the sheet of the library. */
const openProgramForm = inOrder(
  tap(LIST.Add),
  fill(LIST.AddSearch, NEW_NAME),
  apart,
  tap(LIST.Create),
);
const programWorkoutStates = [
  {
    state: 'one',
    shows: [WorkoutName, LIST.card(0), LIST.card(4), LIST.SupersetHead],
    exists: [WORKOUT_MENU, LIST.handle(0), LIST.Add],
    hides: [WorkoutNameField, TOAST_TEST_ID],
  },
  { state: 'one-start', shows: [Start], hides: [WorkoutNameField], scrollTo: Start },
  {
    state: 'one-empty',
    path: APP_ROUTES.programWorkout(PREVIEW_PROGRAM_WORKOUT.Empty),
    shows: [WorkoutName, Start],
    inactive: Start,
    hides: [LIST.card(0)],
  },
  {
    // A workout runs: there is nothing to begin.
    state: 'one-running',
    workout: PREVIEW_WORKOUT.Several,
    shows: [WorkoutName],
    hides: [Start],
    scrollTo: LIST.Add,
  },
  {
    state: 'one-rename',
    act: tap(WorkoutName),
    shows: [LIST.card(0)],
    exists: [WorkoutNameField],
    hides: [TOAST_TEST_ID],
  },
  {
    // «+ Тренировка» of the program: its name is there to be typed.
    state: 'one-new',
    path: APP_ROUTES.tab(TAB.Program),
    act: tap(PROGRAM_TEST_ID.AddWorkout),
    shows: [Start],
    exists: [WorkoutNameField],
    hides: [LIST.card(0)],
  },
  {
    state: 'one-menu',
    act: tap(WORKOUT_MENU),
    shows: [MakeNext, DeleteWorkout],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'one-menu-next',
    path: APP_ROUTES.programWorkout(Next),
    act: tap(WORKOUT_MENU),
    shows: [DeleteWorkout],
    hides: [MakeNext],
  },
  {
    state: 'one-made-next',
    act: inOrder(tap(WORKOUT_MENU), apart, tap(MakeNext)),
    shows: [TOAST_TEST_ID, UNDO, WorkoutName],
    hides: [MakeNext],
  },
  {
    // Back at the program, with three workouts left.
    state: 'one-deleted',
    act: inOrder(tap(WORKOUT_MENU), apart, tap(DeleteWorkout)),
    shows: [TOAST_TEST_ID, UNDO, programWorkout(Next)],
    hides: [WorkoutScreen, programWorkout(First)],
  },
  {
    state: 'one-exercise-menu',
    act: openLine(0),
    shows: [LIST.MenuSheet, LIST.SupersetWith, LIST.Replace, LIST.EditInLibrary, LIST.Remove],
    hides: [LIST.SupersetLeave],
  },
  {
    state: 'one-exercise-menu-superset',
    act: openLine(1),
    shows: [LIST.MenuSheet, LIST.SupersetLeave],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'one-superset-with',
    act: openLine(0, LIST.SupersetWith),
    shows: [LIST.SupersetSheet, LIST.partner(1), LIST.partner(4)],
    hides: [LIST.MenuSheet],
  },
  {
    state: 'one-superset-made',
    act: openLine(3, LIST.SupersetWith, LIST.partner(4)),
    shows: [TOAST_TEST_ID, UNDO],
    hides: [LIST.SupersetSheet],
  },
  {
    state: 'one-superset-left',
    act: openLine(2, LIST.SupersetLeave),
    shows: [TOAST_TEST_ID],
    hides: [LIST.SupersetHead],
  },
  {
    state: 'one-removed',
    act: openLine(0, LIST.Remove),
    shows: [TOAST_TEST_ID, UNDO, LIST.card(3)],
    hides: [LIST.card(4)],
  },
  { state: 'one-add', act: tap(LIST.Add), shows: [LIST.AddSheet], hides: [LIST.MenuSheet] },
  {
    state: 'one-add-search',
    act: inOrder(tap(LIST.Add), fill(LIST.AddSearch, NEW_NAME)),
    shows: [LIST.AddSheet, LIST.Create],
    hides: [LIST.MenuSheet],
  },
  {
    state: 'one-replace',
    act: openLine(0, LIST.Replace),
    shows: [LIST.AddSheet],
    hides: [LIST.MenuSheet],
  },
  {
    state: 'one-form',
    act: openProgramForm,
    shows: [EXERCISE_TEST_ID.Save],
    hides: [LIST.AddSheet, WorkoutScreen],
  },
  {
    // The new one is the last of the workout.
    state: 'one-created',
    act: inOrder(openProgramForm, apart, tap(EXERCISE_TEST_ID.Save)),
    shows: [WorkoutName, LIST.card(5)],
    text: /./,
    hides: [EXERCISE_TEST_ID.Screen],
    scrollTo: LIST.Add,
  },
  {
    state: 'one-library-form',
    act: openLine(0, LIST.EditInLibrary),
    shows: [EXERCISE_TEST_ID.Save],
    hides: [LIST.MenuSheet, WorkoutScreen],
  },
  ...[
    {
      state: 'settings',
      act: openSettings(0),
      shows: [FormName, WeightStep, Equipment],
      hides: [TakeLibrary, TIMER],
    },
    // The one that differs from the library: its form, its end, after the tap on the button, and what is saved then.
    { state: 'settings-own', act: openSettings(2), shows: [TakeLibrary], hides: [TOAST_TEST_ID] },
    {
      state: 'settings-own-end',
      act: openSettings(2),
      shows: [TakeLibrary],
      hides: [TOAST_TEST_ID],
      scrollTo: TakeLibrary,
    },
    {
      state: 'settings-taken',
      act: openSettings(2, TakeLibrary),
      shows: [TOAST_TEST_ID, UNDO, Equipment],
      hides: [TakeLibrary],
    },
    {
      state: 'settings-archived',
      act: openSettings(3),
      shows: [SaveForm, Equipment],
      hides: [EXERCISE_TEST_ID.Archived, EXERCISE_TEST_ID.Return],
    },
    {
      state: 'settings-time',
      act: openSettings(4),
      chosen: TIMER_PLANNED,
      shows: [TIMER_PLANNED],
      hides: [WeightStep, Equipment],
    },
    {
      state: 'settings-cardio',
      path: APP_ROUTES.programWorkout(Next),
      act: openSettings(1),
      shows: [TIMER_PLANNED],
      hides: [WeightStep, Equipment],
    },
    {
      state: 'settings-bodyweight',
      programs: PREVIEW_PROGRAMS.LongestNames,
      isNarrowToo: true,
      act: openSettings(3),
      shows: [FormName, WeightStep],
      hides: [Equipment, TIMER],
    },
    ...[0, 1].map((place) => ({
      state: `settings-longest-names-${place === 0 ? 'words' : 'word'}`,
      programs: PREVIEW_PROGRAMS.LongestNames,
      isNarrowToo: true,
      act: openSettings(place),
      shows: [FormName, Equipment],
      hides: [TakeLibrary],
    })),
  ].map((state) => ({
    ...state,
    hides: [...state.hides, WorkoutScreen, ...LIBRARY_ONLY],
    exists: [Form],
  })),
  {
    state: 'settings-saved',
    act: openSettings(2, TakeLibrary, SaveForm),
    shows: [WorkoutName, TOAST_TEST_ID],
    hides: [Form, UNDO],
  },
  {
    state: 'settings-longest-names-saved',
    programs: PREVIEW_PROGRAMS.LongestNames,
    isNarrowToo: true,
    act: openSettings(0, SaveForm),
    shows: [WorkoutName, TOAST_TEST_ID],
    hides: [Form],
  },
  {
    state: 'one-lifted',
    act: holdOver(LIST.handle(0), LIST.handle(4)),
    shows: [WorkoutName],
    hides: [TOAST_TEST_ID],
  },
  {
    // The running workout, that goes by the names of the program.
    state: 'one-started',
    act: tap(Start),
    shows: [WORKOUT_TEST_ID.Set],
    hides: [WorkoutScreen],
  },
  ...[
    { state: 'one-longest-names', shows: [WorkoutName, LIST.card(3)] },
    {
      state: 'one-longest-names-rename',
      act: tap(WorkoutName),
      shows: [LIST.card(0)],
      exists: [WorkoutNameField],
    },
    { state: 'one-longest-names-menu', act: openLine(0), shows: [LIST.MenuSheet] },
    { state: 'one-longest-names-started', act: tap(Start), shows: [WORKOUT_TEST_ID.Set] },
    { state: 'one-longest-names-day-menu', act: tap(WORKOUT_MENU), shows: [DeleteWorkout] },
    { state: 'one-longest-names-removed', act: openLine(0, LIST.Remove), shows: [TOAST_TEST_ID] },
  ].map((state) => ({
    ...state,
    programs: PREVIEW_PROGRAMS.LongestNames,
    isNarrowToo: true,
    hides: [PROGRAM_TEST_ID.None],
  })),
].map((state) => ({ path: APP_ROUTES.programWorkout(First), ...state }));

/** «Сегодня» while no workout runs. */
const {
  Program: OfProgram,
  First: FirstStart,
  Label,
  Name,
  Back,
  Last,
  Start: StartDay,
  AddExercises,
} = TODAY_TEST_ID;
const { day } = TODAY_TEST_ID;
const {
  First: FirstDay,
  Next: NextDay,
  Third: ThirdDay,
  Empty: EmptyDay,
} = PREVIEW_PROGRAM_WORKOUT;

/** «Записать эти изменения в программу». */
const WRITE_LINEUP = PART_TEST_ID.toggle(WORKOUT_TEST_ID.FinishSheet);
/** The finish of a workout of the program whose second exercise was replaced. */
const openLineupSheet = inOrder(
  tap(StartDay),
  apart,
  tap(WORKOUT_TEST_ID.Complete),
  apart,
  tap(EXERCISE_LIST_TEST_ID.card(1)),
  apart,
  openMenu,
  apart,
  tap(Replace),
  apart,
  tap(EXERCISE_LIST_TEST_ID.FoldAll),
  tap(EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.LongName)),
  apart,
  tap(WORKOUT_TEST_ID.Finish),
);

/** «Сегодня» while nothing runs: the workout of the program, another one, and without a program. */
const idleStates = [
  {
    state: null,
    shows: [Label, Name, StartDay, WORKOUT_TEST_ID.Start],
    exists: [day(FirstDay), day(NextDay), day(ThirdDay), day(EmptyDay)],
    chosen: day(NextDay),
    hides: [Last, AddExercises, WORKOUT_TEST_ID.Running],
  },
  {
    state: 'none',
    programs: PREVIEW_PROGRAMS.None,
    isNarrowToo: true,
    shows: [FirstStart, ChooseReady, CreateFirst, WORKOUT_TEST_ID.Start],
    hides: [OfProgram, WORKOUT_TEST_ID.Running],
  },
  {
    state: 'none-ready',
    programs: PREVIEW_PROGRAMS.None,
    act: tap(ChooseReady),
    ...allReady,
  },
  {
    // The program that was taken has its first workout here, without a weight.
    state: 'none-taken',
    programs: PREVIEW_PROGRAMS.None,
    act: inOrder(
      tap(ChooseReady),
      apart,
      tap(PROGRAM_TEST_ID.ready(PREVIEW_READY_PROGRAM.Beginner)),
    ),
    shows: [Label, Name, StartDay, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [FirstStart, PROGRAM_TEST_ID.Ready],
  },
  {
    // One of the user's own is made, and its tab, which was open before, opens with its name in a field.
    state: 'none-created',
    programs: PREVIEW_PROGRAMS.None,
    act: inOrder(
      tap(tabTestId(TAB.Program)),
      apart,
      tap(tabTestId(TAB.Today)),
      apart,
      async (page) => {
        // The tab «Программа» has a button of this testID too, out of sight.
        await page.locator(`${byTestId(FirstStart)} ${byTestId(CreateFirst)}`).click();
      },
    ),
    shows: [PROGRAM_TEST_ID.Circle],
    exists: [NameField, PROGRAM_TEST_ID.AddWorkout],
    hides: [PROGRAM_TEST_ID.None, TOAST_TEST_ID],
  },
  {
    state: 'chosen',
    act: tap(day(FirstDay)),
    shows: [Back, StartDay],
    chosen: day(FirstDay),
    hides: [Last, AddExercises],
  },
  {
    state: 'chosen-empty',
    act: tap(day(EmptyDay)),
    shows: [Back, AddExercises],
    chosen: day(EmptyDay),
    hides: [Last, StartDay],
  },
  {
    // The empty one opens in the tab «Программа», and the way back from it is the program.
    state: 'add-exercises',
    act: inOrder(tap(day(EmptyDay)), apart, tap(AddExercises)),
    shows: [PROGRAM_TEST_ID.WorkoutScreen],
    hides: [],
  },
  {
    // Seven workouts: one done, one passed over, the next one, which was done before, and four ahead.
    state: 'in-round',
    programs: PREVIEW_PROGRAMS.InRound,
    isNarrowToo: true,
    shows: [Last, StartDay],
    chosen: day(ThirdDay),
    hides: [AddExercises],
  },
  {
    // Begun with the numbers of that time: each of the three choices has its own.
    state: 'in-round-menu',
    programs: PREVIEW_PROGRAMS.InRound,
    act: inOrder(tap(StartDay), apart, openMenu),
    shows: [WORKOUT_TEST_ID.numbers(null)],
    chosen: WORKOUT_TEST_ID.numbers(NUMBERS_FROM.Last),
    text: /65×12 · 65×10$/,
    active: WORKOUT_TEST_ID.numbers(null),
    hides: [WORKOUT_TEST_ID.MenuLocked],
  },
  {
    state: 'in-round-finish-sheet',
    programs: PREVIEW_PROGRAMS.InRound,
    act: inOrder(
      tap(StartDay),
      apart,
      tap(WORKOUT_TEST_ID.Complete),
      apart,
      tap(WORKOUT_TEST_ID.Finish),
    ),
    shows: [WORKOUT_TEST_ID.FinishSheet],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'longest-names',
    programs: PREVIEW_PROGRAMS.LongestNames,
    isNarrowToo: true,
    act: tap(day(FirstDay)),
    shows: [Back, StartDay],
    hides: [AddExercises],
  },
  {
    // Nothing else to choose in the program: no word of it, and no empty room.
    state: 'one-workout',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    shows: [Last, StartDay],
    chosen: day(FirstDay),
    hides: [Back, AddExercises],
  },
  {
    state: 'weight-hint',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    isNarrowToo: true,
    act: tap(StartDay),
    shows: [WORKOUT_TEST_ID.WeightHint, WORKOUT_TEST_ID.TakeWeight],
    text: /105/,
    exists: [WORKOUT_TEST_ID.HideWeightHint],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'weight-taken',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    act: inOrder(tap(StartDay), apart, tap(WORKOUT_TEST_ID.TakeWeight)),
    shows: [PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [WORKOUT_TEST_ID.WeightHint],
  },
  {
    state: 'finish-sheet-lineup',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    isNarrowToo: true,
    act: openLineupSheet,
    shows: [WORKOUT_TEST_ID.FinishSheet, WRITE_LINEUP],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'finish-sheet-written',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    act: inOrder(openLineupSheet, apart, tap(WRITE_LINEUP)),
    shows: [WORKOUT_TEST_ID.FinishSheet, WRITE_LINEUP],
    hides: [TOAST_TEST_ID],
  },
  {
    state: 'finished-in-program',
    programs: PREVIEW_PROGRAMS.OneWorkout,
    act: inOrder(
      openLineupSheet,
      apart,
      tap(WRITE_LINEUP),
      apart,
      tap(PART_TEST_ID.action(WORKOUT_TEST_ID.FinishSheet)),
    ),
    shows: [PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [WORKOUT_TEST_ID.FinishSheet],
  },
  {
    state: 'longest-names-finish-sheet',
    programs: PREVIEW_PROGRAMS.LongestNames,
    isNarrowToo: true,
    act: inOrder(
      tap(day(FirstDay)),
      apart,
      tap(StartDay),
      apart,
      openMenu,
      apart,
      tap(Remove),
      apart,
      tap(WORKOUT_TEST_ID.Complete),
      apart,
      tap(WORKOUT_TEST_ID.Finish),
    ),
    shows: [WORKOUT_TEST_ID.FinishSheet, WRITE_LINEUP],
    hides: [AddExercises],
  },
];

/** The card of a paused workout, and its two ways to an end. */
const pausedStates = [
  {
    state: 'paused',
    workout: PREVIEW_WORKOUT.Paused,
    shows: [WORKOUT_TEST_ID.Clock],
    text: /^12:34$/,
    exists: [WORKOUT_TEST_ID.Resume, WORKOUT_TEST_ID.Finish],
    hides: [WORKOUT_TEST_ID.Running, WORKOUT_TEST_ID.Start],
  },
  {
    state: 'paused-undone',
    workout: PREVIEW_WORKOUT.PausedUndone,
    shows: [WORKOUT_TEST_ID.Paused],
    exists: [WORKOUT_TEST_ID.Resume, WORKOUT_TEST_ID.Cancel],
    hides: [WORKOUT_TEST_ID.Running, WORKOUT_TEST_ID.Finish],
  },
  {
    state: 'paused-finish-sheet',
    workout: PREVIEW_WORKOUT.Paused,
    act: tap(WORKOUT_TEST_ID.Finish),
    shows: [WORKOUT_TEST_ID.FinishSheet],
    hides: [WORKOUT_TEST_ID.Running],
  },
  {
    // The day is named when it is not today's.
    state: 'paused-days',
    workout: PREVIEW_WORKOUT.PausedDays,
    shows: [WORKOUT_TEST_ID.Paused],
    text: /с \d+ [а-я]+.*, \d+:\d\d/,
    hides: [WORKOUT_TEST_ID.Running],
  },
  {
    // The set nobody stopped counts among the done ones, with a line of its own.
    state: 'paused-finish-sheet-running',
    workout: PREVIEW_WORKOUT.PausedRunning,
    act: tap(WORKOUT_TEST_ID.Finish),
    shows: [WORKOUT_TEST_ID.FinishSheet],
    text: /0:25/,
    hides: [WORKOUT_TEST_ID.Running],
  },
  {
    // «Отменить» of a cancelled one: paused as it was, and on «Сегодня».
    state: 'paused-back',
    workout: PREVIEW_WORKOUT.PausedUndone,
    act: inOrder(tap(WORKOUT_TEST_ID.Cancel), tap(PART_TEST_ID.action(TOAST_TEST_ID))),
    shows: [WORKOUT_TEST_ID.Paused],
    hides: [WORKOUT_TEST_ID.Start, WORKOUT_TEST_ID.Screen],
  },
  {
    // Opened by the address of its screen it leads here too.
    state: 'paused-by-address',
    workout: PREVIEW_WORKOUT.Paused,
    path: APP_ROUTES.workout(),
    shows: [WORKOUT_TEST_ID.Paused],
    hides: [WORKOUT_TEST_ID.Screen],
  },
  {
    state: 'paused-resumed',
    workout: PREVIEW_WORKOUT.Paused,
    act: tap(WORKOUT_TEST_ID.Resume),
    shows: [WORKOUT_TEST_ID.Set],
    hides: [WORKOUT_TEST_ID.Paused],
  },
];

const finishWorkout = inOrder(
  tap(WORKOUT_TEST_ID.Finish),
  apart,
  tap(PART_TEST_ID.action(WORKOUT_TEST_ID.FinishSheet)),
);
/** The form of the own exercise of the workout that was just finished, which began with it. */
const openOwnAfterFinish = inOrder(finishWorkout, tap(tabTestId(TAB.Library)), openOwn);

const VIEWPORT = { width: 390, height: 844 };
/** The narrowest phone: what has little room beside something else is shown on it too. */
const NARROW_WIDTH = 360;
const atEachWidth = ({ isNarrowToo = false, ...shown }) => [
  shown,
  ...(isNarrowToo
    ? [
        {
          ...shown,
          state: `${shown.state}-${NARROW_WIDTH}`,
          width: NARROW_WIDTH,
        },
      ]
    : []),
];

/**
 * The workout, and what only each of its states shows; `left` is the workout that runs at the end, when it
 * is not the one the preview began with.
 */
const workoutStates = (words) => [
  {
    state: 'workout-empty',
    workout: PREVIEW_WORKOUT.Empty,
    shows: [EXERCISE_LIST_TEST_ID.Empty, WORKOUT_TEST_ID.Clock],
    hides: [EXERCISE_LIST_TEST_ID.card(0), EXERCISE_LIST_TEST_ID.AddSheet],
  },
  {
    state: 'workout-first',
    workout: PREVIEW_WORKOUT.First,
    shows: [EXERCISE_LIST_TEST_ID.card(0)],
    text: words.squat,
    exists: [PagesAfter, SPREAD],
    // It was never done, so it has no maximum yet.
    hides: [PagesBefore, Begun, Maximum, EXERCISE_LIST_TEST_ID.Empty],
  },
  {
    state: 'workout-middle',
    workout: PREVIEW_WORKOUT.Middle,
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, PagesBefore, PagesAfter],
    hides: [Begun],
  },
  {
    // A tap on the edges over the open set: every set has its row, the open one its place among them.
    state: 'workout-spread',
    workout: PREVIEW_WORKOUT.Middle,
    act: tap(PART_TEST_ID.toggle(PagesBefore)),
    shows: [PART_TEST_ID.row(Rows, 0), PART_TEST_ID.row(Rows, 4), PART_TEST_ID.toggle(Rows)],
    inside: [Rows, WORKOUT_TEST_ID.Set],
    hides: [SPREAD, PagesBefore, PagesAfter],
  },
  {
    // The last set chosen there is the top page, though it is not its turn.
    state: 'workout-chosen',
    workout: PREVIEW_WORKOUT.Middle,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.row(Rows, 4))),
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, PagesBefore],
    hides: [PagesAfter, Rows],
  },
  {
    // A done set is corrected: it stays on top after «Сохранить», and the message has no «Отменить».
    state: 'workout-corrected',
    workout: PREVIEW_WORKOUT.Middle,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.row(Rows, 0)), apart, tap(Complete)),
    shows: [WORKOUT_TEST_ID.Set, TOAST_TEST_ID],
    exists: [SPREAD, PagesAfter],
    hides: [PagesBefore, Rows, PART_TEST_ID.action(TOAST_TEST_ID)],
  },
  {
    // With every set done the new one is open among the rows.
    state: 'workout-set-added',
    workout: PREVIEW_WORKOUT.Last,
    act: inOrder(tap(Complete), apart, tap(PART_TEST_ID.add(Rows))),
    shows: [PART_TEST_ID.row(Rows, 4), PART_TEST_ID.toggle(Rows)],
    inside: [Rows, WORKOUT_TEST_ID.Set],
    hides: [SPREAD, PART_TEST_ID.row(Rows, 5)],
    scrollTo: PART_TEST_ID.toggle(Rows),
  },
  {
    state: 'workout-set-deleted',
    workout: PREVIEW_WORKOUT.Middle,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.delete(WORKOUT_TEST_ID.Set))),
    shows: [PART_TEST_ID.row(Rows, 0), PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [SPREAD, PART_TEST_ID.row(Rows, 4)],
  },
  {
    // The weight step shows its choices in the open set.
    state: 'workout-weight-step',
    workout: PREVIEW_WORKOUT.Middle,
    act: tap(PART_TEST_ID.toggle(WORKOUT_TEST_ID.WeightStep)),
    shows: [WORKOUT_TEST_ID.WeightStep, Complete],
    inside: [WORKOUT_TEST_ID.Set, WORKOUT_TEST_ID.WeightStep],
    exists: [PagesBefore, PagesAfter],
    hides: [Rows],
  },
  {
    // Its last set is done: the rows stay, and nothing is left to stack them under.
    state: 'workout-all-done',
    workout: PREVIEW_WORKOUT.Last,
    act: tap(Complete),
    shows: [0, 1, 2, 3, 4].map((index) => PART_TEST_ID.row(Rows, index)),
    hides: [WORKOUT_TEST_ID.Set, PART_TEST_ID.toggle(Rows), SPREAD],
  },
  {
    state: 'workout-last',
    workout: PREVIEW_WORKOUT.Last,
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, PagesBefore],
    hides: [PagesAfter, Begun],
  },
  {
    // One set with nothing in it: nothing to spread, and «Готово» takes no tap.
    state: 'workout-unfilled',
    workout: PREVIEW_WORKOUT.Unfilled,
    shows: [WORKOUT_TEST_ID.Set, Complete],
    inactive: Complete,
    hides: [SPREAD, PagesBefore, PagesAfter],
  },
  {
    // Under the only set, without the weight it is counted from.
    state: 'workout-warm-up-no-weight',
    workout: PREVIEW_WORKOUT.Unfilled,
    shows: [PART_TEST_ID.add(Rows), AddWarmUp],
    inactive: AddWarmUp,
    hides: [SPREAD],
    scrollTo: AddWarmUp,
  },
  {
    state: 'workout-warm-up-offer',
    workout: PREVIEW_WORKOUT.First,
    isNarrowToo: true,
    act: tap(SPREAD),
    shows: [PART_TEST_ID.add(Rows), AddWarmUp],
    active: AddWarmUp,
    hides: [SPREAD],
    scrollTo: AddWarmUp,
  },
  {
    // Its first set is open, among the rows as they were.
    state: 'workout-warm-up-spread',
    workout: PREVIEW_WORKOUT.First,
    act: inOrder(tap(SPREAD), apart, tap(AddWarmUp)),
    shows: [PART_TEST_ID.row(Rows, 1), PART_TEST_ID.row(Rows, 6)],
    inside: [Rows, WORKOUT_TEST_ID.Set],
    hides: [AddWarmUp, PART_TEST_ID.row(Rows, 0)],
  },
  {
    // One is done: a page before the open one.
    state: 'workout-warm-up-stack',
    workout: PREVIEW_WORKOUT.First,
    isNarrowToo: true,
    act: inOrder(tap(SPREAD), apart, tap(AddWarmUp), apart, tap(Complete)),
    shows: [WORKOUT_TEST_ID.Set, RestOpen],
    exists: [SPREAD, PagesBefore, PagesAfter],
    hides: [Rows],
  },
  {
    state: 'workout-several',
    workout: PREVIEW_WORKOUT.Several,
    shows: [
      EXERCISE_LIST_TEST_ID.card(0),
      EXERCISE_LIST_TEST_ID.card(1),
      EXERCISE_LIST_TEST_ID.card(2),
    ],
    // The first is finished, the second is open at its second set.
    labels: {
      [EXERCISE_LIST_TEST_ID.card(0)]: /\b3\D+3\b/,
      [EXERCISE_LIST_TEST_ID.card(2)]: /\b0\D+2\b/,
    },
    inside: [EXERCISE_LIST_TEST_ID.card(1), WORKOUT_TEST_ID.Set],
    exists: [PagesBefore, PagesAfter],
    hides: [Begun],
  },
  {
    // The third exercise is opened while the second is begun.
    state: 'workout-begun',
    workout: PREVIEW_WORKOUT.Several,
    act: tap(EXERCISE_LIST_TEST_ID.card(2)),
    shows: [Begun],
    text: words.untouched,
    hides: [PagesBefore],
  },
  {
    // Its turn is in the first exercise; the other one is a line under it.
    state: 'workout-superset',
    workout: PREVIEW_WORKOUT.Superset,
    shows: [SupersetHead, card(1), card(2)],
    labels: { [SupersetHead]: /4/, [card(1)]: /\b1\D+5\b/ },
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [Begun],
  },
  {
    state: 'workout-superset-spread',
    workout: PREVIEW_WORKOUT.Superset,
    act: tap(card(1)),
    shows: [PART_TEST_ID.row(EXERCISE_LIST_TEST_ID.within(1, Rows), 4)],
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [PART_TEST_ID.toggle(Rows)],
  },
  {
    // Both sets of the second round are done: the rest is of the round.
    state: 'workout-superset-rest',
    workout: PREVIEW_WORKOUT.Superset,
    act: inOrder(tap(Complete), apart, tap(Complete)),
    shows: [RestOpen, RestTime],
    labels: { [SupersetHead]: /3/, [card(1)]: /\b2\D+5\b/ },
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [Locked],
  },
  {
    // The exercise that waits for that rest names it so, in place of «Готово» and in its menu.
    state: 'workout-superset-rest-locked',
    workout: PREVIEW_WORKOUT.Superset,
    act: inOrder(tap(Complete), apart, tap(Complete), apart, tap(card(2))),
    shows: [Locked, TakeExercise, ToTimer, RestOpen],
    inside: [card(2), WORKOUT_TEST_ID.Set],
    hides: [Complete],
    scrollTo: ToTimer,
  },
  {
    state: 'workout-superset-rest-menu',
    workout: PREVIEW_WORKOUT.Superset,
    act: inOrder(tap(Complete), apart, tap(Complete), apart, tap(card(2)), apart, openMenu),
    shows: [MenuLocked, MenuSheet],
    inactive: numbers(NUMBERS_FROM.Last),
    hides: [EXERCISE_LIST_TEST_ID.SupersetSheet],
  },
  {
    // Between two warm-ups the rest is of their own exercise, on its bar and for the one that waits.
    state: 'workout-superset-warm-up',
    workout: PREVIEW_WORKOUT.SupersetToBegin,
    act: inOrder(tap(SPREAD), apart, tap(AddWarmUp), apart, tap(Complete)),
    shows: [SupersetHead, RestOpen],
    labels: { [SupersetHead]: /3/ },
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [Locked],
  },
  {
    state: 'workout-superset-warm-up-locked',
    workout: PREVIEW_WORKOUT.SupersetToBegin,
    act: inOrder(tap(SPREAD), apart, tap(AddWarmUp), apart, tap(Complete), apart, tap(card(2))),
    shows: [Locked, TakeExercise, ToTimer, RestOpen],
    inside: [card(2), WORKOUT_TEST_ID.Set],
    hides: [Complete],
    scrollTo: ToTimer,
  },
  {
    state: 'workout-superset-closed',
    workout: PREVIEW_WORKOUT.Superset,
    act: tap(card(2)),
    shows: [SupersetHead, card(0), card(1), Begun],
    inside: [card(2), WORKOUT_TEST_ID.Set],
    hides: [EXERCISE_LIST_TEST_ID.SupersetSheet],
  },
  {
    // An exercise that stands alone may join the superset by either of its own.
    state: 'workout-superset-sheet',
    workout: PREVIEW_WORKOUT.Superset,
    act: inOrder(tap(card(2)), apart, openMenu, apart, tap(EXERCISE_LIST_TEST_ID.SupersetWith)),
    shows: [partner(0), partner(1), EXERCISE_LIST_TEST_ID.SupersetFromLibrary],
    hides: [MenuSheet, partner(2)],
  },
  {
    // The count of its title beside «Удалить», and a long name beside the dots of six sets.
    state: 'workout-superset-timed',
    workout: PREVIEW_WORKOUT.SupersetTimed,
    isNarrowToo: true,
    shows: [SupersetHead, card(1), WORKOUT_TEST_ID.StartTimer],
    labels: { [card(1)]: /\b1\D+6\b/ },
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [Begun],
  },
  {
    state: 'workout-superset-timed-closed',
    workout: PREVIEW_WORKOUT.SupersetTimed,
    isNarrowToo: true,
    act: tap(card(2)),
    shows: [card(0), card(1), Begun],
    inside: [card(2), WORKOUT_TEST_ID.Set],
    hides: [StartTimer],
    scrollTo: SupersetHead,
  },
  {
    // The longest names, of words and of one word: closed, open and spread.
    state: 'workout-longest-names',
    workout: PREVIEW_WORKOUT.LongestNames,
    isNarrowToo: true,
    act: inOrder(tap(card(1)), apart, tap(card(2))),
    shows: [card(0), SupersetHead, PART_TEST_ID.row(EXERCISE_LIST_TEST_ID.within(2, Rows), 4)],
    inside: [card(1), WORKOUT_TEST_ID.Set],
    hides: [Locked],
    scrollTo: card(0),
  },
  {
    // The message names three of them, and has its «Отменить».
    state: 'workout-longest-names-joined',
    workout: PREVIEW_WORKOUT.LongestNames,
    isNarrowToo: true,
    act: inOrder(
      tap(card(1)),
      apart,
      openMenu,
      apart,
      tap(EXERCISE_LIST_TEST_ID.SupersetWith),
      apart,
      tap(partner(3)),
    ),
    shows: [TOAST_TEST_ID, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [EXERCISE_LIST_TEST_ID.SupersetSheet],
  },
  {
    // The rest of one of them: its name in the bar, and in what says why another one waits.
    state: 'workout-longest-names-locked',
    workout: PREVIEW_WORKOUT.LongestNames,
    isNarrowToo: true,
    act: inOrder(tap(card(3)), apart, tap(Complete), apart, tap(card(0))),
    shows: [Locked, RestOpen, RestTime],
    hides: [Complete],
    scrollTo: Locked,
  },
  {
    // The most sets with the largest numbers, and a name of three words.
    state: 'workout-limits',
    workout: PREVIEW_WORKOUT.Limits,
    act: tap(card(0)),
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD],
    inside: [card(0), WORKOUT_TEST_ID.Set],
    hides: [Rows],
  },
  {
    // The second number is still being typed, and «Готово» is ready to take it.
    state: 'workout-typed',
    workout: PREVIEW_WORKOUT.Unfilled,
    act: inOrder(
      fill(`${WEIGHT_FIELD}-field`, '80'),
      fill(`${WORKOUT_TEST_ID.Set}-reps-field`, '8'),
    ),
    shows: [Complete],
    active: Complete,
    hides: [SPREAD],
  },
  {
    // The bar is under the exercises, and the one that rests is open.
    state: 'workout-rest',
    workout: PREVIEW_WORKOUT.Resting,
    shows: [RestTime],
    text: /^(1:00|0:5\d)$/,
    exists: [RestOpen, RestLess, RestMore, RestEnd],
    hides: [Locked],
  },
  {
    state: 'workout-rest-over',
    workout: PREVIEW_WORKOUT.RestOver,
    shows: [RestTime],
    text: /^\+0:[12]\d$/,
    exists: [RestOpen, RestEnd],
    hides: [Locked],
  },
  {
    // The other exercise waits: its numbers are pale, and in place of «Готово» it says why.
    state: 'workout-rest-locked',
    workout: PREVIEW_WORKOUT.Resting,
    act: tap(EXERCISE_LIST_TEST_ID.card(1)),
    shows: [Locked, TakeExercise, ToTimer, RestEnd],
    inside: [EXERCISE_LIST_TEST_ID.card(1), Locked],
    hides: [Complete, WORKOUT_TEST_ID.WeightStep],
  },
  {
    // Its sets are spread out without «+ Подход».
    state: 'workout-rest-locked-spread',
    workout: PREVIEW_WORKOUT.Resting,
    act: inOrder(tap(EXERCISE_LIST_TEST_ID.card(1)), apart, tap(SPREAD)),
    shows: [PART_TEST_ID.row(Rows, 2), PART_TEST_ID.toggle(Rows)],
    inside: [Rows, Locked],
    hides: [PART_TEST_ID.add(Rows)],
  },
  {
    // The message is over the name and the time of the rest, and none of its buttons.
    state: 'workout-rest-toast',
    workout: PREVIEW_WORKOUT.Resting,
    act: tap(PART_TEST_ID.delete(WORKOUT_TEST_ID.Set)),
    shows: [PART_TEST_ID.action(TOAST_TEST_ID), RestLess, RestMore, RestEnd],
    hides: [Locked],
  },
  {
    // The second of three sets, with its time, «Старт» and what its timer does.
    state: 'workout-timed',
    workout: PREVIEW_WORKOUT.Timed,
    shows: [StartTimer, PART_TEST_ID.delete(WORKOUT_TEST_ID.Set), TimerMode],
    chosen: `${TimerMode}-${SET_TIMER_MODE.Planned}`,
    exists: [SPREAD, PagesBefore, PagesAfter],
    hides: [Complete, `${TIME_FIELD}-field`, StopTimer],
  },
  {
    // It runs: the time runs down, and «Стоп» is in place of «−», «Старт» and «+».
    state: 'workout-timed-running',
    workout: PREVIEW_WORKOUT.TimedRunning,
    shows: [RunningTime],
    text: /^(0:20|0:1\d)$/,
    exists: [StopTimer, TimerMode, PART_TEST_ID.delete(WORKOUT_TEST_ID.Set)],
    hides: [StartTimer, PART_TEST_ID.less(TIME_FIELD), Complete, Locked],
  },
  {
    // Past its plan in «До остановки»: red, and up.
    state: 'workout-timed-over',
    workout: PREVIEW_WORKOUT.TimedOver,
    shows: [RunningTime],
    text: /^\+0:[01]\d$/,
    exists: [StopTimer],
    chosen: `${TimerMode}-${SET_TIMER_MODE.UntilStopped}`,
    hides: [StartTimer],
  },
  {
    // The rest in «По таймеру»: the bar says that the next set begins by itself.
    state: 'workout-timed-rest',
    workout: PREVIEW_WORKOUT.TimedResting,
    shows: [RestTime],
    text: /^(1:00|0:5\d)$/,
    exists: [RestOpen, RestEnd, StartTimer, TimerMode],
    hides: [Locked],
  },
  {
    // Another exercise waits for that set, and only stopping it helps.
    state: 'workout-timed-locked',
    workout: PREVIEW_WORKOUT.TimedOver,
    act: tap(EXERCISE_LIST_TEST_ID.card(1)),
    shows: [Locked, ToTimer],
    inside: [EXERCISE_LIST_TEST_ID.card(1), Locked],
    hides: [Complete, StopTimer, TakeExercise],
  },
  {
    // So does another set of its exercise.
    state: 'workout-timed-locked-set',
    workout: PREVIEW_WORKOUT.TimedOver,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.row(Rows, 2))),
    shows: [Locked, ToTimer],
    inside: [EXERCISE_LIST_TEST_ID.card(0), Locked],
    hides: [StartTimer, StopTimer, TimerMode, PART_TEST_ID.delete(WORKOUT_TEST_ID.Set)],
  },
  {
    // «Старт» of cardio: 5…1, with the distance still to be entered.
    state: 'workout-timed-cardio-prepares',
    workout: PREVIEW_WORKOUT.TimedCardio,
    act: tap(StartTimer),
    shows: [RunningTime],
    text: /^[1-5]$/,
    exists: [StopTimer, `${WORKOUT_TEST_ID.Set}-distance`],
    hides: [StartTimer],
  },
  {
    state: 'workout-timed-cardio',
    workout: PREVIEW_WORKOUT.TimedCardio,
    act: tap(`${TimerMode}-${SET_TIMER_MODE.UntilStopped}`),
    shows: [TimerMode, `${WORKOUT_TEST_ID.Set}-distance`],
    chosen: `${TimerMode}-${SET_TIMER_MODE.UntilStopped}`,
    hides: [Complete],
  },
  {
    // A done one is corrected in an ordinary row.
    state: 'workout-timed-done',
    workout: PREVIEW_WORKOUT.Timed,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.row(Rows, 0))),
    shows: [WORKOUT_TEST_ID.Set, Complete, PART_TEST_ID.delete(WORKOUT_TEST_ID.Set)],
    exists: [`${TIME_FIELD}-field`],
    hides: [TimerMode],
  },
  {
    // Its distance was not entered yet: «Сохранить» waits for it.
    state: 'workout-timed-cardio-done',
    workout: PREVIEW_WORKOUT.TimedCardio,
    act: inOrder(tap(SPREAD), apart, tap(PART_TEST_ID.row(Rows, 0))),
    shows: [Complete],
    inactive: Complete,
    hides: [TimerMode],
  },
  {
    state: 'workout-cancel',
    workout: PREVIEW_WORKOUT.First,
    shows: [WORKOUT_TEST_ID.Cancel],
    hides: [WORKOUT_TEST_ID.Finish],
    scrollTo: WORKOUT_TEST_ID.Cancel,
  },
  {
    // At once: «Сегодня», and a message with «Отменить».
    state: 'workout-cancelled',
    workout: PREVIEW_WORKOUT.First,
    act: tap(WORKOUT_TEST_ID.Cancel),
    left: PREVIEW_WORKOUT.None,
    shows: [WORKOUT_TEST_ID.Start, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [WORKOUT_TEST_ID.Screen, WORKOUT_TEST_ID.Running],
  },
  {
    state: 'workout-back',
    workout: PREVIEW_WORKOUT.First,
    act: inOrder(tap(WORKOUT_TEST_ID.Cancel), tap(PART_TEST_ID.action(TOAST_TEST_ID))),
    shows: [EXERCISE_LIST_TEST_ID.card(0), WORKOUT_TEST_ID.Set],
    hides: [TOAST_TEST_ID],
  },
  {
    // By a tap over the spread sets, of the last workout with it, though an earlier one was stronger.
    state: 'workout-last-time',
    workout: PREVIEW_WORKOUT.Past,
    act: inOrder(tap(SPREAD), apart, tap(WORKOUT_TEST_ID.LastTime)),
    isNarrowToo: true,
    shows: [PART_TEST_ID.bubble(WORKOUT_TEST_ID.LastTime)],
    text: /^102.5×5 · 102.5×5 · 100×5$/,
    exists: [Rows, WORKOUT_TEST_ID.LastTime],
    hides: [SPREAD],
  },
  {
    // It starts from its best time, 100×5, and not from the last, 90×8.
    state: 'workout-best-time',
    workout: PREVIEW_WORKOUT.Past,
    act: inOrder(
      openSheet,
      fill(EXERCISE_LIST_TEST_ID.AddSearch, words.untouched),
      tap(EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.Untouched)),
      apart,
      tap(SPREAD),
    ),
    shows: [PART_TEST_ID.row(Rows, 1)],
    text: /100\s*5$/,
    inside: [EXERCISE_LIST_TEST_ID.card(1), WORKOUT_TEST_ID.Set],
    hides: [PART_TEST_ID.row(Rows, 2), EXERCISE_LIST_TEST_ID.AddSheet],
  },
  {
    // Of the best set of all time, 102.5×5, at the foot of the stack.
    state: 'workout-maximum',
    workout: PREVIEW_WORKOUT.Past,
    isNarrowToo: true,
    shows: [Maximum],
    text: /115[.,]5/,
    exists: [PART_TEST_ID.action(Maximum), SPREAD],
    hides: [Rows, MaximumSheet],
  },
  {
    // Under the spread sets and over «Свернуть».
    state: 'workout-maximum-spread',
    workout: PREVIEW_WORKOUT.Past,
    act: tap(SPREAD),
    shows: [Maximum, PART_TEST_ID.toggle(Rows)],
    exists: [PART_TEST_ID.action(Maximum)],
    hides: [SPREAD],
    scrollTo: PART_TEST_ID.toggle(Rows),
  },
  {
    // «Как считается», with the set and the calculation.
    state: 'workout-maximum-sheet',
    workout: PREVIEW_WORKOUT.Past,
    act: tap(PART_TEST_ID.action(Maximum)),
    isNarrowToo: true,
    shows: [MaximumSheet],
    text: /102[.,]5 × 36 \/ \(37 − 5\) ≈ 115[.,]5/,
    exists: [PART_TEST_ID.action(MaximumSheet)],
    hides: [TOAST_TEST_ID],
  },
  {
    // Both times with their sets: the last one is not the strongest.
    state: 'workout-menu',
    workout: PREVIEW_WORKOUT.Past,
    act: openMenu,
    shows: [numbers(NUMBERS_FROM.Last)],
    text: /102.5×5 · 102.5×5 · 100×5$/,
    exists: [numbers(NUMBERS_FROM.Best), Replace, EditInLibrary, Remove],
    active: numbers(NUMBERS_FROM.Best),
    hides: [MenuLocked, MenuNote],
  },
  {
    // The one chosen is marked when the sheet opens again.
    state: 'workout-menu-chosen',
    workout: PREVIEW_WORKOUT.Past,
    act: inOrder(openMenu, apart, tap(numbers(NUMBERS_FROM.Last)), apart, openMenu),
    chosen: numbers(NUMBERS_FROM.Last),
    shows: [MenuSheet],
    hides: [MenuLocked],
  },
  {
    // A row for each side in the open set.
    state: 'workout-sides',
    workout: PREVIEW_WORKOUT.Sides,
    isNarrowToo: true,
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, LEFT_FIELD, RIGHT_FIELD],
    hides: [Rows, ONE_NUMBER],
  },
  {
    state: 'workout-sides-spread',
    workout: PREVIEW_WORKOUT.Sides,
    act: tap(SPREAD),
    isNarrowToo: true,
    shows: [Rows, WORKOUT_TEST_ID.LastTime, PART_TEST_ID.row(Rows, 0), PART_TEST_ID.row(Rows, 2)],
    hides: [SPREAD, ONE_NUMBER],
  },
  {
    state: 'workout-sides-menu',
    workout: PREVIEW_WORKOUT.Sides,
    act: openMenu,
    chosen: `${WORKOUT_TEST_ID.Sides}-${SIDES.Apart}`,
    shows: [numbers(NUMBERS_FROM.Last)],
    text: /20×10 · 20×10 · 20×10\/8$/,
    hides: [MenuLocked, MenuNote],
  },
  {
    // The weaker side stays of the sets not done, and «Отменить» brings the other back; the done set keeps both.
    state: 'workout-sides-together',
    workout: PREVIEW_WORKOUT.Sides,
    act: inOrder(openMenu, apart, tap(`${WORKOUT_TEST_ID.Sides}-${SIDES.Together}`)),
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, ONE_NUMBER, UNDO],
    hides: [MenuSheet, LEFT_FIELD],
  },
  {
    // A diamond for the done set by the sides, dots for the others; in the closed row under them diamonds alone.
    state: 'workout-both-kinds',
    workout: PREVIEW_WORKOUT.BothKinds,
    shows: [EXERCISE_LIST_TEST_ID.card(1)],
    exists: [SPREAD, ONE_NUMBER, FIRST_DOT],
    hides: [Rows, LEFT_FIELD],
  },
  {
    // A tap on its diamond opens the done set, in the two rows it was recorded with.
    state: 'workout-both-kinds-done',
    workout: PREVIEW_WORKOUT.BothKinds,
    act: tap(FIRST_DOT),
    shows: [WORKOUT_TEST_ID.Set],
    exists: [SPREAD, LEFT_FIELD, RIGHT_FIELD],
    hides: [Rows, ONE_NUMBER],
  },
  {
    // One column «повт», with both numbers of that set in it.
    state: 'workout-both-kinds-spread',
    workout: PREVIEW_WORKOUT.BothKinds,
    act: tap(SPREAD),
    isNarrowToo: true,
    shows: [PART_TEST_ID.row(Rows, 0)],
    text: /5\/5/,
    exists: [ONE_NUMBER],
    hides: [SPREAD, LEFT_FIELD],
  },
  {
    // An exercise that was never done, with a note.
    state: 'workout-menu-never',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(tap(EXERCISE_LIST_TEST_ID.card(2)), apart, openMenu),
    shows: [MenuNote],
    inactive: numbers(NUMBERS_FROM.Best),
    hides: [MenuLocked],
  },
  {
    // The rest of another exercise runs.
    state: 'workout-menu-locked',
    workout: PREVIEW_WORKOUT.Resting,
    act: inOrder(tap(EXERCISE_LIST_TEST_ID.card(1)), apart, openMenu),
    shows: [MenuLocked],
    text: words.squat,
    inactive: numbers(NUMBERS_FROM.Last),
    hides: [MenuNote],
  },
  {
    // A set of the exercise itself runs.
    state: 'workout-menu-running',
    workout: PREVIEW_WORKOUT.TimedRunning,
    act: openMenu,
    shows: [MenuLocked],
    inactive: numbers(NUMBERS_FROM.Last),
    hides: [MenuNote],
  },
  {
    state: 'workout-replace',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openMenu, apart, tap(Replace)),
    shows: [EXERCISE_LIST_TEST_ID.AddSheet],
    text: words.untouched,
    exists: [EXERCISE_LIST_TEST_ID.FoldAll],
    hides: [MenuSheet],
  },
  {
    // The one with a done set stays, and the new one is after it.
    state: 'workout-replaced',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(
      openMenu,
      apart,
      tap(Replace),
      apart,
      fill(EXERCISE_LIST_TEST_ID.AddSearch, words.squat),
      tap(EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.Squat)),
    ),
    shows: [EXERCISE_LIST_TEST_ID.card(2), PART_TEST_ID.action(TOAST_TEST_ID)],
    inside: [EXERCISE_LIST_TEST_ID.card(2), WORKOUT_TEST_ID.Set],
    exists: [EXERCISE_LIST_TEST_ID.card(3)],
    hides: [EXERCISE_LIST_TEST_ID.AddSheet],
  },
  {
    state: 'workout-removed',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openMenu, apart, tap(Remove)),
    shows: [TOAST_TEST_ID, PART_TEST_ID.action(TOAST_TEST_ID)],
    exists: [EXERCISE_LIST_TEST_ID.card(1)],
    hides: [MenuSheet, EXERCISE_LIST_TEST_ID.card(2)],
  },
  {
    // The form without the button that takes the exercise to the archive.
    state: 'workout-edit-in-library',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openMenu, apart, tap(EditInLibrary)),
    shows: [EXERCISE_TEST_ID.Save],
    exists: [EXERCISE_TEST_ID.History],
    hides: [EXERCISE_TEST_ID.Archive, MenuSheet],
    scrollTo: EXERCISE_TEST_ID.History,
  },
  {
    state: 'workout-finish',
    workout: PREVIEW_WORKOUT.Middle,
    shows: [WORKOUT_TEST_ID.Finish],
    hides: [WORKOUT_TEST_ID.Cancel],
    scrollTo: WORKOUT_TEST_ID.Finish,
  },
  {
    // 4 of 8 are done, 4 are not.
    state: 'workout-finish-sheet',
    workout: PREVIEW_WORKOUT.Several,
    act: tap(WORKOUT_TEST_ID.Finish),
    shows: [WORKOUT_TEST_ID.FinishSheet],
    text: /\b4\D+8\D+4\b/,
    hides: [TOAST_TEST_ID],
  },
  {
    // All 5 are done: the sheet has no other number.
    state: 'workout-finish-sheet-done',
    workout: PREVIEW_WORKOUT.Last,
    act: inOrder(tap(Complete), apart, tap(WORKOUT_TEST_ID.Finish)),
    shows: [WORKOUT_TEST_ID.FinishSheet],
    text: /^\D+5\D+5\D+$/,
    hides: [TOAST_TEST_ID],
  },
  {
    // «Сегодня» again, and the message with its «Отменить».
    state: 'workout-finished',
    workout: PREVIEW_WORKOUT.Several,
    act: finishWorkout,
    left: PREVIEW_WORKOUT.None,
    shows: [WORKOUT_TEST_ID.Start, TOAST_TEST_ID, PART_TEST_ID.action(TOAST_TEST_ID)],
    hides: [WORKOUT_TEST_ID.Screen],
  },
  {
    // The workout again, with the exercise that was open and those that were not done.
    state: 'workout-finish-undone',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(finishWorkout, apart, tap(PART_TEST_ID.action(TOAST_TEST_ID))),
    shows: [
      EXERCISE_LIST_TEST_ID.card(0),
      EXERCISE_LIST_TEST_ID.card(1),
      EXERCISE_LIST_TEST_ID.card(2),
    ],
    labels: {
      [EXERCISE_LIST_TEST_ID.card(0)]: /\b3\D+3\b/,
      [EXERCISE_LIST_TEST_ID.card(2)]: /\b0\D+2\b/,
    },
    inside: [EXERCISE_LIST_TEST_ID.card(1), WORKOUT_TEST_ID.Set],
    hides: [TOAST_TEST_ID],
  },
  {
    // An own exercise with a finished workout.
    state: 'form-own-archive',
    workout: PREVIEW_WORKOUT.Own,
    act: openOwnAfterFinish,
    left: PREVIEW_WORKOUT.None,
    shows: [EXERCISE_TEST_ID.Archive],
    hides: [EXERCISE_TEST_ID.Delete, Reset],
    scrollTo: EXERCISE_TEST_ID.Archive,
  },
  {
    // It stands in the archive beside the one of the catalog.
    state: 'archive-own',
    workout: PREVIEW_WORKOUT.Own,
    act: inOrder(
      openOwnAfterFinish,
      tap(EXERCISE_TEST_ID.Archive),
      tap(PART_TEST_ID.back(LIBRARY_TEST_ID.GroupScreen)),
      openArchive,
    ),
    left: PREVIEW_WORKOUT.None,
    shows: [exerciseId(PREVIEW_EXERCISE.InGroup)],
    text: PREVIEW_NAME.InGroup,
    hides: [LIBRARY_TEST_ID.ArchiveEmpty],
  },
  {
    state: 'workout-add',
    workout: PREVIEW_WORKOUT.Empty,
    act: openSheet,
    shows: [EXERCISE_LIST_TEST_ID.FoldAll, EXERCISE_LIST_TEST_ID.group(MUSCLE_GROUP.Chest)],
    hides: [EXERCISE_LIST_TEST_ID.offered('')],
  },
  {
    state: 'workout-add-open',
    workout: PREVIEW_WORKOUT.Empty,
    act: inOrder(openSheet, tap(EXERCISE_LIST_TEST_ID.group(MUSCLE_GROUP.Chest))),
    shows: [EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.Edited)],
    text: PREVIEW_NAME.Edited,
    hides: [EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.Untouched)],
  },
  {
    state: 'workout-add-search',
    workout: PREVIEW_WORKOUT.Empty,
    act: inOrder(openSheet, fill(EXERCISE_LIST_TEST_ID.AddSearch, words.untouched)),
    shows: [EXERCISE_LIST_TEST_ID.offered(PREVIEW_CATALOG.Untouched)],
    text: words.untouched,
    hides: [
      EXERCISE_LIST_TEST_ID.FoldAll,
      EXERCISE_LIST_TEST_ID.group(''),
      EXERCISE_LIST_TEST_ID.NothingFound,
    ],
  },
  {
    state: 'workout-add-nothing-found',
    workout: PREVIEW_WORKOUT.Empty,
    act: inOrder(openSheet, fill(EXERCISE_LIST_TEST_ID.AddSearch, FINDS_NOTHING)),
    shows: [EXERCISE_LIST_TEST_ID.NothingFound, EXERCISE_LIST_TEST_ID.Create],
    hides: [EXERCISE_LIST_TEST_ID.FoldAll, EXERCISE_LIST_TEST_ID.offered('')],
  },
  {
    // The form of the workout has every type.
    state: 'workout-form',
    workout: PREVIEW_WORKOUT.Several,
    act: openWorkoutForm,
    chosen: formTypeId(EXERCISE_TYPE.WeightReps),
    shows: [EXERCISE_TEST_ID.Save],
    exists: [formTypeId(EXERCISE_TYPE.Time), formTypeId(EXERCISE_TYPE.Cardio)],
    hides: [EXERCISE_LIST_TEST_ID.AddSheet, LIBRARY_TEST_ID.Lookalike],
  },
  {
    state: 'workout-form-cardio',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openWorkoutForm, tap(formTypeId(EXERCISE_TYPE.Cardio))),
    chosen: formTypeId(EXERCISE_TYPE.Cardio),
    shows: [Units, `${Sets}-open-distance`],
    exists: [`${Sets}-open-timeSec`, `${Fields}-${CARDIO_FIELD.Time}`],
    hides: [EXERCISE_LIST_TEST_ID.AddSheet],
  },
  {
    state: 'workout-form-lookalike',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openWorkoutForm, fill(EXERCISE_TEST_ID.Name, PREVIEW_NAME.InGroup)),
    shows: [LIBRARY_TEST_ID.Lookalike],
    text: PREVIEW_NAME.InGroup,
    hides: [EXERCISE_LIST_TEST_ID.AddSheet],
  },
  {
    // The exercise is the last one of the workout, open, and the message has no «Отменить».
    state: 'workout-created',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(openWorkoutForm, tap(EXERCISE_TEST_ID.Save)),
    shows: [EXERCISE_LIST_TEST_ID.card(3), TOAST_TEST_ID],
    text: NEW_NAME,
    inside: [EXERCISE_LIST_TEST_ID.card(3), WORKOUT_TEST_ID.Set],
    hides: [EXERCISE_TEST_ID.Screen, PART_TEST_ID.action(TOAST_TEST_ID)],
  },
  {
    // «Возможно, это» puts the exercise found there instead.
    state: 'workout-found',
    workout: PREVIEW_WORKOUT.Several,
    act: inOrder(
      openWorkoutForm,
      fill(EXERCISE_TEST_ID.Name, PREVIEW_NAME.InGroup),
      tap(LIBRARY_TEST_ID.Lookalike),
    ),
    shows: [EXERCISE_LIST_TEST_ID.card(3), TOAST_TEST_ID],
    text: PREVIEW_NAME.InGroup,
    hides: [EXERCISE_TEST_ID.Screen, PART_TEST_ID.action(TOAST_TEST_ID)],
  },
];

/** The day it is in the captures of «Прогресс», so that the months and the days of them are always the same. */
const HISTORY_TODAY = '2026-12-08';
/** A day with one workout, one with two, and one whose workout has each thing that is said of a past exercise. */
const HISTORY_DAY = { one: '2026-12-07', two: '2026-11-13', remarks: '2026-12-04' };
const firstOfDay = (page) => page.click(`[data-testid^="${HISTORY_TEST_ID.ofDay('')}"]`);
const { All, DaySheet, Delete, GoOn, Month, MonthBefore, MonthAfter, NotRead, PastScreen, Repeat } =
  HISTORY_TEST_ID;
const openDay = (day) => tap(HISTORY_TEST_ID.day(day));
const openTwo = inOrder(tap(MonthBefore), openDay(HISTORY_DAY.two));
const WORKOUT_IN_LIST = HISTORY_TEST_ID.workout('');
/** The open set of an exercise that is corrected. */
const PAST_SET = PART_TEST_ID.open(HISTORY_TEST_ID.Sets);

const { Duration, DurationGraph, DurationNoGraph, Year, YearBefore, YearAfter } = HISTORY_TEST_ID;
const period = (kind) => tap(`${HISTORY_TEST_ID.Period}-${kind}`);
/** A tap in the middle of the graph. */
const midGraph = tap(PART_TEST_ID.line(DurationGraph));

/** «Прогресс»: the history in each of its states. */
const progressStates = [
  {
    state: 'calendar',
    history: PREVIEW_HISTORY.Several,
    isNarrowToo: true,
    shows: [Month, HISTORY_TEST_ID.ThisWeek, All],
    inactive: MonthAfter,
    labels: { [All]: /38$/ },
    hides: [WORKOUT_IN_LIST, DaySheet, NotRead],
  },
  {
    state: 'duration',
    history: PREVIEW_HISTORY.Several,
    isNarrowToo: true,
    chosen: `${HISTORY_TEST_ID.Period}-${PERIOD.Year}`,
    shows: [Duration, PART_TEST_ID.greatest(DurationGraph), PART_TEST_ID.ends(DurationGraph)],
    hides: [NotRead, DurationNoGraph, Year, PART_TEST_ID.bubble(DurationGraph)],
    scrollTo: All,
  },
  {
    // What the workout in the middle was.
    state: 'duration-point',
    history: PREVIEW_HISTORY.Several,
    act: midGraph,
    isNarrowToo: true,
    shows: [PART_TEST_ID.bubble(DurationGraph)],
    hides: [NotRead],
    scrollTo: All,
  },
  {
    // The first year with a workout, which has one.
    state: 'duration-year',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(period(PERIOD.CalendarYear), tap(YearBefore)),
    isNarrowToo: true,
    shows: [Year, DurationNoGraph],
    inactive: YearBefore,
    active: YearAfter,
    hides: [NotRead, DurationGraph],
    scrollTo: All,
  },
  {
    // Two workouts on two of its days, and a way on in both directions.
    state: 'month-before',
    history: PREVIEW_HISTORY.Several,
    act: tap(MonthBefore),
    isNarrowToo: true,
    shows: [Month, HISTORY_TEST_ID.day(HISTORY_DAY.two)],
    active: MonthAfter,
    hides: [HISTORY_TEST_ID.ThisWeek],
  },
  {
    state: 'day',
    history: PREVIEW_HISTORY.Several,
    act: openTwo,
    shows: [DaySheet],
    text: /7:30[^]+19:00/,
    hides: [PastScreen],
  },
  {
    // Back from a workout of that day.
    state: 'day-back',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openTwo, apart, firstOfDay, apart, tap(PART_TEST_ID.back(PastScreen))),
    shows: [DaySheet],
    text: /7:30[^]+19:00/,
    hides: [PastScreen],
  },
  {
    // One of the two is deleted: the sheet has the other one, and «Отменить» over it.
    state: 'day-deleted',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openTwo, apart, firstOfDay, apart, tap(Delete)),
    shows: [DaySheet],
    text: /^(?![^]*7:30)[^]*19:00/,
    hides: [PastScreen],
  },
  {
    state: 'list',
    history: PREVIEW_HISTORY.Several,
    act: tap(All),
    isNarrowToo: true,
    shows: [HISTORY_TEST_ID.monthOfList('2026-12')],
    hides: [PastScreen],
    scrollTo: HISTORY_TEST_ID.monthOfList('2026-11'),
  },
  {
    state: 'workout',
    history: PREVIEW_HISTORY.Several,
    act: openDay(HISTORY_DAY.one),
    shows: [HISTORY_TEST_ID.When, HISTORY_TEST_ID.exercise(3), Repeat, Delete],
    hides: [Month, NotRead, GoOn],
  },
  {
    // The last one, which ended today, may go on; any may be repeated while none runs.
    state: 'workout-just-finished',
    history: PREVIEW_HISTORY.JustFinished,
    act: openDay(HISTORY_TODAY),
    isNarrowToo: true,
    shows: [GoOn, Repeat, Delete],
    hides: [Month, NotRead],
    scrollTo: Delete,
  },
  {
    state: 'workout-go-on',
    history: PREVIEW_HISTORY.JustFinished,
    act: inOrder(openDay(HISTORY_TODAY), apart, tap(GoOn)),
    shows: [WORKOUT_TEST_ID.Screen, WORKOUT_TEST_ID.Finish],
    hides: [PastScreen],
  },
  {
    // Over the past one, which stays where it was.
    state: 'workout-repeat',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openDay(HISTORY_DAY.one), apart, tap(Repeat)),
    shows: [WORKOUT_TEST_ID.Screen, WORKOUT_TEST_ID.Set],
    hides: [HISTORY_TEST_ID.Repeat],
  },
  {
    // A warm-up, the sides apart, what was not done, other units and another type; how long it took is not known.
    state: 'workout-remarks',
    history: PREVIEW_HISTORY.Several,
    act: openDay(HISTORY_DAY.remarks),
    isNarrowToo: true,
    shows: [HISTORY_TEST_ID.exercise(0)],
    text: /40×10 · 80×5 · 80×5 · .*: 3$/,
    exists: [HISTORY_TEST_ID.exercise(4)],
    hides: [Month, NotRead],
  },
  {
    // The warm-up first and open; of what was not done, of its units and of its type an open one says nothing.
    state: 'workout-open',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openDay(HISTORY_DAY.remarks), apart, tap(HISTORY_TEST_ID.exercise(0))),
    isNarrowToo: true,
    shows: [HISTORY_TEST_ID.exercise(0), PAST_SET],
    exists: [PART_TEST_ID.row(HISTORY_TEST_ID.Sets, 2)],
    hides: [PART_TEST_ID.row(HISTORY_TEST_ID.Sets, 3)],
  },
  {
    state: 'workout-open-sides',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openDay(HISTORY_DAY.remarks), apart, tap(HISTORY_TEST_ID.exercise(1))),
    isNarrowToo: true,
    shows: [HISTORY_TEST_ID.exercise(1), `${PAST_SET}-repsLeft`, `${PAST_SET}-repsRight`],
    hides: [`${PAST_SET}-reps-`],
  },
  {
    // The only set, which may be deleted here, in the units it was recorded in.
    state: 'workout-open-only',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openDay(HISTORY_DAY.remarks), apart, tap(HISTORY_TEST_ID.exercise(4))),
    isNarrowToo: true,
    shows: [PAST_SET, PART_TEST_ID.delete(PAST_SET)],
    hides: [PART_TEST_ID.row(HISTORY_TEST_ID.Sets, 0)],
    scrollTo: HISTORY_TEST_ID.Delete,
  },
  {
    // The last done set took the exercise along, and nothing opens.
    state: 'workout-set-deleted',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(
      openDay(HISTORY_DAY.remarks),
      apart,
      tap(HISTORY_TEST_ID.exercise(4)),
      apart,
      tap(PART_TEST_ID.delete(PAST_SET)),
    ),
    shows: [HISTORY_TEST_ID.exercise(3), TOAST_TEST_ID, UNDO],
    hides: [HISTORY_TEST_ID.exercise(4), PAST_SET],
  },
  {
    // «История» again at once, and the message with its «Отменить».
    state: 'deleted',
    history: PREVIEW_HISTORY.Several,
    act: inOrder(openDay(HISTORY_DAY.one), apart, tap(Delete)),
    shows: [Month, TOAST_TEST_ID, UNDO],
    hides: [PastScreen],
  },
  {
    state: 'longest-names',
    history: PREVIEW_HISTORY.LongestNames,
    act: tap(All),
    isNarrowToo: true,
    shows: [All],
    hides: [PastScreen],
    scrollTo: All,
  },
  {
    state: 'longest-names-day',
    history: PREVIEW_HISTORY.LongestNames,
    act: openDay(HISTORY_DAY.one),
    isNarrowToo: true,
    shows: [DaySheet],
    hides: [PastScreen],
  },
  {
    state: 'longest-names-workout',
    history: PREVIEW_HISTORY.LongestNames,
    act: inOrder(openDay(HISTORY_DAY.one), apart, firstOfDay),
    isNarrowToo: true,
    shows: [HISTORY_TEST_ID.exercise(1)],
    hides: [DaySheet],
  },
  {
    // The notice in the place of the days; ‹ › lead on.
    state: 'month-unreadable',
    history: PREVIEW_HISTORY.UnreadableMonths,
    act: tap(MonthBefore),
    isNarrowToo: true,
    shows: [Month, NotRead, All],
    active: MonthAfter,
    hides: [HISTORY_TEST_ID.Count, HISTORY_TEST_ID.day(HISTORY_DAY.two)],
  },
  { state: 'none', shows: [HISTORY_TEST_ID.None], hides: [Month, All, NotRead] },
  {
    state: 'unreadable',
    history: PREVIEW_HISTORY.Unreadable,
    shows: [NotRead],
    hides: [Month, All, HISTORY_TEST_ID.None],
  },
];

/** What is captured: every tab as it opens, the library, the programs, the workout. */
const scenesIn = (language) => [
  ...TABS.filter((tab) => ![TAB.Today, TAB.Library, TAB.Program, TAB.Progress].includes(tab)).map(
    (tab) => ({
      tab,
      state: null,
    }),
  ),
  ...progressStates.flatMap(atEachWidth).map((expected) => ({
    tab: TAB.Progress,
    state: expected.state,
    width: expected.width,
    history: expected.history,
    today: HISTORY_TODAY,
    act: expected.act,
    expected,
  })),
  ...idleStates.flatMap(atEachWidth).map((expected) => ({
    tab: TAB.Today,
    state: expected.state,
    width: expected.width,
    programs: expected.programs,
    act: expected.act,
    expected,
  })),
  ...[...libraryStates(FOUND_BY_SYNONYM[language], CATALOG_NAME[language]), ...formStates].map(
    (library) => ({
      tab: TAB.Library,
      state: library.state,
      workout: library.workout,
      act: library.act,
      expected: library,
    }),
  ),
  ...[...programStates, ...programWorkoutStates].flatMap(atEachWidth).map((expected) => ({
    tab: TAB.Program,
    path: expected.path,
    workout: expected.workout,
    state: expected.state,
    width: expected.width,
    programs: expected.programs,
    act: expected.act,
    expected,
  })),
  {
    tab: TAB.Today,
    state: 'running',
    workout: PREVIEW_WORKOUT.Several,
    expected: {
      shows: [WORKOUT_TEST_ID.Running],
      hides: [WORKOUT_TEST_ID.Start, WORKOUT_TEST_ID.Paused],
    },
  },
  ...pausedStates.map((expected) => ({
    tab: TAB.Today,
    path: expected.path,
    state: expected.state,
    workout: expected.workout,
    act: expected.act,
    expected,
  })),
  // The screen that stands in for an app whose database is refused.
  ...Object.values(DATABASE_REFUSAL).map((database) => ({
    tab: TAB.Today,
    state: `database-${database}`,
    database,
    expected: { shows: [RUNTIME_FAILED_TEST_ID], hides: [tabScreenTestId(TAB.Today)] },
  })),
  ...workoutStates(CATALOG_NAME[language])
    .flatMap(atEachWidth)
    .map((expected) => ({
      tab: TAB.Today,
      path: APP_ROUTES.workout(),
      state: expected.state,
      width: expected.width,
      workout: expected.workout,
      act: expected.act,
      left: expected.left,
      expected,
    })),
];
const APART_MS = 1000;
const SETTLE_MS = 600;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
};

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const list = (name, all) => arg(name, null)?.split(',') ?? all;

const dist = resolve(arg('dist', join(MOBILE, 'dist', 'web')));
const out = resolve(arg('out', join(ROOT, 'docs', 'screenshots', 'previews')));
const locale = arg('locale', 'ru-RU');
const [language] = locale.split('-');
if (!LOCALES.includes(language)) {
  throw new Error(`--locale ${locale}: the app speaks ${LOCALES.join(', ')}`);
}
if (!Object.hasOwn(FOUND_BY_SYNONYM, language)) {
  throw new Error(`--locale ${locale}: FOUND_BY_SYNONYM has no search example in ${language}`);
}
if (!Object.hasOwn(CATALOG_NAME, language)) {
  throw new Error(`--locale ${locale}: CATALOG_NAME has no name in ${language}`);
}

const exportWeb = () => {
  const run = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', dist], {
    cwd: MOBILE,
    stdio: 'inherit',
  });
  if (run.status !== 0) throw new Error('expo export -p web failed');
};

/** Static files of the export; any other path gets index.html (expo-router, single output). */
const serve = () =>
  new Promise((done) => {
    const server = createServer((req, res) => {
      const path = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      const file = existsSync(path) && statSync(path).isFile() ? path : join(dist, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => done(server));
  });

/** Throws unless the element is visible and shows text: a blank capture never passes. */
const expectText = async (page, testId, what) => {
  const element = page.locator(byTestId(testId)).first();
  await element.waitFor({ state: 'visible' });
  const text = (await element.innerText()).trim();
  if (text.length === 0) throw new Error(`${what}: ${testId} is on the page but shows no text`);
  return text;
};

/** Throws unless the page root says the preview's store holds what the URL asked for. */
const expectSelection = async (page, selection, what) => {
  const root = page.locator('html');
  for (const key of Object.values(PREVIEW_QUERY)) {
    const shown = await root.getAttribute(previewStateAttribute(key));
    if (shown !== selection[key]) {
      throw new Error(`${what}: the preview shows ${key} ${String(shown)}`);
    }
  }
};

/** Throws unless the screen is in the state the scene names, and in no other. */
const expectState = async (
  page,
  { chosen, shows, exists = [], labels = {}, inside, text, hides, inactive, active, scrollTo },
  what,
) => {
  if (chosen !== undefined) {
    const choice = page.locator(`${byTestId(chosen)}[aria-selected="true"]:visible`);
    await choice.waitFor({ state: 'visible' });
  }
  for (const testId of shows) {
    const shown = await expectText(page, testId, what);
    if (text !== undefined && shown.search(text) < 0) {
      throw new Error(`${what}: ${testId} does not show «${String(text)}»`);
    }
  }
  // Drawn, with no text of its own.
  for (const testId of exists) {
    if ((await page.locator(byTestId(testId)).count()) !== 1) {
      throw new Error(`${what}: ${testId} is not on the page`);
    }
  }
  // What a part says of itself, such as how many of its sets are done.
  for (const [testId, said] of Object.entries(labels)) {
    const label = (await page.locator(byTestId(testId)).getAttribute('aria-label')) ?? '';
    if (!said.test(label)) throw new Error(`${what}: ${testId} says «${label}»`);
  }
  if (inside !== undefined) {
    const [outer, inner] = inside;
    if ((await page.locator(`${byTestId(outer)} ${byTestId(inner)}:visible`).count()) !== 1) {
      throw new Error(`${what}: ${inner} is not in ${outer}`);
    }
  }
  for (const [testId, count] of [
    [inactive, 1],
    [active, 0],
  ]) {
    if (testId === undefined) continue;
    if ((await page.locator(`${byTestId(testId)}${INACTIVE}`).count()) !== count) {
      throw new Error(`${what}: ${testId} is ${count === 0 ? 'inactive' : 'active'}`);
    }
  }
  for (const start of hides) {
    const others = await page.locator(`[data-testid^="${start}"]:visible`).count();
    if (others > 0) throw new Error(`${what}: ${start} is on the page`);
  }
  if (scrollTo !== undefined) await page.locator(byTestId(scrollTo)).scrollIntoViewIfNeeded();
};

const capture = async (page, base, shot) => {
  const selection = previewSelection(
    shot.theme,
    shot.mode,
    shot.workout,
    shot.database,
    shot.programs,
    shot.history,
  );
  const search = previewSearch(selection);
  await page.setViewportSize({ ...VIEWPORT, width: shot.width ?? VIEWPORT.width });
  // In the middle of the day, by the time of this machine; it runs on from there.
  if (shot.today !== undefined) await page.clock.install({ time: `${shot.today}T12:00:00` });
  await page.goto(`${base}${shot.path ?? APP_ROUTES.tab(shot.tab)}${search}`);
  const what = `${shot.tab} ${shot.state ?? ''} ${search}`;
  await page.evaluate('document.fonts.ready');
  await shot.act?.(page);
  await page.waitForTimeout(SETTLE_MS);
  // Checked last, right before the capture: what the screenshot shows is what is checked.
  if (shot.expected === undefined) await expectText(page, tabScreenTestId(shot.tab), what);
  else await expectState(page, shot.expected, what);
  const { left = selection[PREVIEW_QUERY.Workout] } = shot;
  await expectSelection(page, { ...selection, [PREVIEW_QUERY.Workout]: left }, what);
  const state = shot.state === null ? '' : `-${shot.state}`;
  const file = join(out, `${shot.tab}-${shot.theme}-${shot.mode}${state}.png`);
  await page.screenshot({ path: file });
  return file;
};

/** A cold start opens "/": it must land on the first tab, never on an unmatched route. */
const checkStart = async (browser, base) => {
  const page = await browser.newPage({ viewport: VIEWPORT, locale });
  await page.goto(`${base}${APP_ROUTES.start()}`);
  await expectText(page, tabScreenTestId(FIRST_TAB), `start route ${APP_ROUTES.start()}`);
  process.stdout.write(`start route ${APP_ROUTES.start()} → ${page.url()}\n`);
  await page.close();
};

const main = async () => {
  if (!process.argv.includes('--skip-export')) exportWeb();
  const { chromium } = await import('playwright');
  mkdirSync(out, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    await checkStart(browser, base);
    for (const theme of list('themes', THEMES)) {
      for (const mode of list('modes', MODES)) {
        const context = await browser.newContext({
          viewport: VIEWPORT,
          locale,
          colorScheme: mode,
          // Nothing is captured half way: a mark is either there or gone.
          reducedMotion: 'reduce',
        });
        const shown = list('tabs', TABS);
        const states = list('states', null);
        const scenes = scenesIn(language).filter(
          ({ tab, state }) =>
            shown.includes(tab) &&
            (states?.includes((state ?? tab).replace(`-${NARROW_WIDTH}`, '')) ?? true),
        );
        for (const scene of scenes) {
          const page = await context.newPage();
          process.stdout.write(`${await capture(page, base, { ...scene, theme, mode })}\n`);
          await page.close();
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
};

main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exit(1);
});
