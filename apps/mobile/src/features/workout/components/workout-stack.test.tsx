import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeHistory,
  makeSettings,
  makeWorkout,
  makeWorkoutSet,
  SQUAT,
  TEST_NOW,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { Dimensions, type PressableProps } from 'react-native';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PART_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { RevealContext } from '@/components/ui/use-reveal';
import { countingDb } from '@/lib/db/testing/counting-db';
import { appStore } from '@/lib/store/app-store';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { TOUCH } from '@/lib/theme/tokens';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, setId } from '@/testing/workout-cards';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutFeed } from './workout-feed';
import { WorkoutScreen } from './workout-screen';

// The sets of the open exercise as a stack and spread out (requirements 5.2).

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

type Slop = { readonly top: number; readonly bottom: number; readonly left: number };
/** How far the touch zone of a control goes past what is drawn: react-native-web leaves it out of the page. */
const slops = vi.hoisted(() => new Map<string, unknown>());
vi.mock('react-native', async (original) => {
  const native = await original<typeof import('react-native')>();
  return {
    ...native,
    Pressable: (props: PressableProps) => {
      if (props.testID !== undefined) slops.set(props.testID, props.hitSlop);
      return <native.Pressable {...props} />;
    },
  };
});
const slopOf = (id: string) => slops.get(id) as Slop;
type Measure =
  | 'paddingBottom'
  | 'paddingTop'
  | 'marginTop'
  | 'marginBottom'
  | 'borderTopWidth'
  | 'minHeight'
  | 'lineHeight';
/** A size as it is styled: jsdom lays nothing out. */
const styled = (element: Element, measure: Measure) =>
  parseFloat(getComputedStyle(element)[measure]);

const { card, Menu, SupersetHead } = EXERCISE_LIST_TEST_ID;
const { Set: SET, Complete, Foot, Maximum, PagesBefore, PagesAfter, Rows, Dots } = WORKOUT_TEST_ID;
const SPREAD = PART_TEST_ID.toggle(Foot);
const BEFORE = PART_TEST_ID.toggle(PagesBefore);
const AFTER = PART_TEST_ID.toggle(PagesAfter);
const FOLD = PART_TEST_ID.toggle(Rows);
const DELETE = PART_TEST_ID.delete(SET);
/** Of sums that are equal. */
const ROUNDING = 1e-6;
const REPS = `${SET}-reps`;
const row = (index: number) => PART_TEST_ID.row(Rows, index);
const WORKOUT = makeWorkout();
const EIGHTS = Array.from({ length: 5 }, () => [80, 8] as const);

const nothing = () => undefined;

let db: ReturnType<typeof countingDb>;
let app: AppHarness;
let m: Mounted;
const { find, byTestId, labels, tap, tapTwice, typeIn } = gesturesOn(() => m.container);
const open = () => {
  m = mount(<WorkoutScreen />);
};
const around = (id: string): HTMLElement => {
  const { parentElement } = byTestId(id);
  if (parentElement === null) throw new Error(`nothing around ${id}`);
  return parentElement;
};
/** Longer than two taps that are one. */
const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
const isSpread = () => find(Rows) !== null;
/** The open set, by the number it shows. */
const openSet = () => /Подход (\d+)/.exec(byTestId(SET).textContent)?.[1];
const dots = () => labels(`${Dots}-`);

beforeEach(() => {
  stopPhoneTime();
  forgetWorkoutUi();
  db = countingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT), db);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [WORKOUT],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it.each([
  ['the edges over the open set', BEFORE],
  ['the edges under it', AFTER],
  ['the arrow of the foot', SPREAD],
])('a tap on %s spreads the sets out, and «Свернуть» stacks them again', (_, id) => {
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0, 1]);
  open();
  expect(byTestId(id).getAttribute('aria-expanded')).toBe('false');
  expect(labelOf(byTestId(id))).toBe('Все подходы');
  tapSlowly(id);
  expect(find(id)).toBeNull();
  expect(byTestId(Rows).textContent).toMatch(/^#кгповт/);
  expect([0, 1, 3, 4].map((index) => labelOf(byTestId(row(index))))).toEqual([
    'Подход 1, сделан: Вес, кг 80; Повторы 8',
    'Подход 2, сделан: Вес, кг 80; Повторы 8',
    'Подход 4: Вес, кг 80; Повторы 8',
    'Подход 5: Вес, кг 80; Повторы 8',
  ]);
  // The open set stands in its place, between its neighbours.
  expect(byTestId(row(1)).nextElementSibling?.contains(byTestId(SET))).toBe(true);
  expect(openSet()).toBe('3');
  expect(byTestId(FOLD).getAttribute('aria-expanded')).toBe('true');
  tapSlowly(FOLD);
  expect(isSpread()).toBe(false);
  expect(openSet()).toBe('3');
});

it.each([1, 2, 4])(
  'with %i sets done before the open one a tap on «⋯» is not for their edges',
  (count) => {
    seedCard(
      app,
      0,
      SQUAT.slug,
      EIGHTS,
      Array.from({ length: count }, (_, place) => place),
    );
    open();
    const title = around(Menu);
    const edges = byTestId(BEFORE);
    expect(edges.previousElementSibling).toBe(title);
    // Between what is drawn of the two. In a title of more lines «⋯» stands in its middle, so it is only further.
    const between = styled(title, 'paddingBottom') + styled(edges, 'marginTop');
    expect(slopOf(Menu).bottom).toBeGreaterThan(0);
    expect(slopOf(BEFORE).top).toBeGreaterThan(0);
    expect(slopOf(Menu).bottom + slopOf(BEFORE).top).toBeLessThanOrEqual(between);
  },
);

it.each([1, 1.3, 2])(
  'with a font of %d a tap on the edges is not for «Удалить» under them',
  (fontScale) => {
    vi.spyOn(Dimensions, 'get').mockReturnValue({ width: 411, height: 914, scale: 2, fontScale });
    seedCard(app, 0, SQUAT.slug, EIGHTS, [0]);
    open();
    const button = byTestId(DELETE);
    const label = button.lastElementChild ?? button;
    const drawn = fontScale * styled(label, 'lineHeight') + 2 * styled(button, 'paddingTop');
    const set = byTestId(SET);
    const inHead = Math.max(0, styled(around(DELETE), 'minHeight') - drawn) / 2;
    const between = styled(set, 'borderTopWidth') + styled(set, 'paddingTop') + inHead;
    expect(between).toBeGreaterThan(0);
    expect(slopOf(DELETE).top).toBeLessThanOrEqual(between + ROUNDING);
  },
);

it.each([1, 2])(
  'in a superset, with %i of three sets done, the arrow of the foot and ⓘ have the least touch zone, between the edges and the end',
  (count) => {
    const sets = EIGHTS.slice(0, 3);
    const squat = seedCard(app, 0, SQUAT.slug, sets, [...sets.keys()].slice(0, count));
    seedSuperset(app, [squat, seedCard(app, 1, DEADLIFT.slug, sets)]);
    openCard(squat);
    open();
    const foot = around(SPREAD);
    const [body, height] = [foot.parentElement ?? foot, styled(foot, 'minHeight')];
    for (const id of [SPREAD, PART_TEST_ID.action(Maximum)]) {
      const drawn = styled(byTestId(id), 'minHeight');
      const { top, bottom } = slopOf(id);
      expect(drawn + top + bottom).toBeGreaterThanOrEqual(TOUCH.minDp);
      // Each stands in the middle of the foot.
      const inside = (height - drawn) / 2;
      const over =
        styled(foot, 'marginTop') +
        (find(AFTER) === null ? styled(byTestId(SET), 'marginBottom') : 0);
      expect(top).toBeLessThanOrEqual(inside + over);
      expect(bottom).toBeLessThanOrEqual(inside + styled(body, 'paddingBottom'));
    }
    if (find(AFTER) !== null) expect(slopOf(AFTER)).toMatchObject({ top: 0, bottom: 0 });
  },
);

it('among the spread sets the zones of ⓘ and of «Свернуть» do not meet', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0]);
  open();
  tapSlowly(SPREAD);
  const how = PART_TEST_ID.action(Maximum);
  const line = around(how);
  expect(line.nextElementSibling).toBe(byTestId(FOLD));
  expect(slopOf(how).bottom + slopOf(FOLD).top).toBeLessThanOrEqual(styled(line, 'marginBottom'));
  const { top, bottom } = slopOf(FOLD);
  expect(styled(byTestId(FOLD), 'minHeight') + top + bottom).toBe(TOUCH.minDp);
});

it('«Прошлый раз» has the least touch zone, under the dots and over the first row', () => {
  app.seed(
    makeHistory([
      {
        workout: { localDay: '2026-01-03' },
        cards: [{ key: SQUAT.slug, sets: [{ weight: 100, reps: 5 }] }],
      },
    ]),
  );
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0]);
  open();
  tapSlowly(SPREAD);
  const title = byTestId(WORKOUT_TEST_ID.LastTime);
  const { top, bottom } = slopOf(WORKOUT_TEST_ID.LastTime);
  expect(styled(title, 'minHeight') + top + bottom).toBe(TOUCH.minDp);
  // Over it the zones of the dots end.
  expect(top).toBe(0);
  const rows = byTestId(Rows);
  const [line, head] = [rows.previousElementSibling ?? rows, rows.firstElementChild ?? rows];
  expect(line.contains(title)).toBe(true);
  expect(bottom).toBeLessThanOrEqual(styled(line, 'paddingBottom') + styled(head, 'minHeight'));
});

it('the head of a closed superset has the least touch zone, between ⠿ and its first exercise', () => {
  seedSuperset(app, [
    seedCard(app, 0, SQUAT.slug, EIGHTS),
    seedCard(app, 1, DEADLIFT.slug, EIGHTS),
  ]);
  openCard(seedCard(app, 2, SQUAT.slug, EIGHTS));
  open();
  const { top, bottom, left } = slopOf(SupersetHead);
  expect(styled(byTestId(SupersetHead), 'minHeight') + top + bottom).toBe(TOUCH.minDp);
  expect(bottom).toBeLessThanOrEqual(styled(around(SupersetHead), 'paddingBottom'));
  // The zone of ⠿ takes the whole space between the two.
  expect(left).toBe(0);
});

it('a tap on a set makes it the top page, a done one too', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0]);
  open();
  tapSlowly(SPREAD);
  tapSlowly(row(0));
  expect([isSpread(), openSet()]).toEqual([false, '1']);
  tapSlowly(SPREAD);
  tapSlowly(row(3));
  expect([isSpread(), openSet()]).toEqual([false, '4']);
});

it('any set may be done in any order: its dot is the done one, and «Готово» stacks again', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  open();
  tapSlowly(SPREAD);
  tapSlowly(row(4));
  tapSlowly(SPREAD);
  tapSlowly(Complete);
  expect(app.rows(TABLE_NAME.WorkoutSets).filter(({ doneAt }) => doneAt !== null)).toMatchObject([
    { id: setId(0, 4) },
  ]);
  expect(dots()).toEqual(['Подход 1', 'Подход 2', 'Подход 3', 'Подход 4', 'Подход 5, сделан']);
  expect([isSpread(), openSet()]).toEqual([false, '1']);
});

// Requirements «5.2а»: «Сделано N из M» is of the working sets.
it('a warm-up is in no count of the card, done or not', () => {
  const id = seedCard(
    app,
    0,
    SQUAT.slug,
    [
      [80, 8],
      [80, 8],
      [80, 8],
      [80, 8],
      [80, 8],
    ],
    [0],
  );
  const warmUp = { workoutExerciseId: id, isWarmUp: true, weight: 40, reps: 10 };
  app.seed({
    [TABLE_NAME.WorkoutSets]: [
      makeWorkoutSet({ ...warmUp, id: testUuid(900), position: 0, doneAt: TEST_NOW }),
      makeWorkoutSet({ ...warmUp, id: testUuid(901), position: 1 }),
    ],
  });
  open();
  expect(dots()).toEqual(['Подход 1, сделан', 'Подход 2', 'Подход 3', 'Подход 4', 'Подход 5']);
});

it('with every set done the sets are spread, and there is nothing to stack them under', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0, 1, 2, 3]);
  open();
  tapSlowly(SPREAD);
  tapSlowly(Complete);
  expect(byTestId(Rows).querySelectorAll('[aria-label*="сделан"]')).toHaveLength(5);
  for (const id of [SET, FOLD, SPREAD, BEFORE]) expect(find(id)).toBeNull();
});

// Requirements 5.2 «Подход у упражнения один».
it('under the only set of an exercise is «+ Подход», before its first «Готово»; two sets are a stack without it', () => {
  seedCard(app, 0, SQUAT.slug, [[80, 8]]);
  open();
  const ADD = PART_TEST_ID.add(Rows);
  expect([isSpread(), find(SPREAD)]).toEqual([false, null]);
  tapSlowly(ADD);
  // The set whose turn it is stays open.
  expect([isSpread(), openSet(), find(ADD)]).toEqual([false, '1', null]);
  expect(find(SPREAD)).not.toBeNull();
  tapSlowly(SPREAD);
  expect(byTestId(Rows).contains(byTestId(SET))).toBe(true);
  expect(find(ADD)).not.toBeNull();
});

it('a second fast tap is not for what comes under the finger', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  open();
  tap(SPREAD);
  tapTwice(row(2));
  expect([isSpread(), openSet()]).toEqual([true, '1']);
});

it('what is typed is taken before the page changes, and a refused text keeps the page', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  open();
  const reps = () => app.rows(TABLE_NAME.WorkoutSets).map((set) => set.reps);
  typeIn(`${REPS}-field`, '1,5');
  tapSlowly(SPREAD);
  expect(isSpread()).toBe(false);
  typeIn(`${REPS}-field`, '12');
  tapSlowly(SPREAD);
  expect(isSpread()).toBe(true);
  typeIn(`${REPS}-field`, '1,5');
  tapSlowly(row(2));
  expect([isSpread(), openSet()]).toEqual([true, '1']);
  typeIn(`${REPS}-field`, '1,5');
  tapSlowly(FOLD);
  expect(isSpread()).toBe(true);
  typeIn(`${REPS}-field`, '10');
  tapSlowly(row(2));
  expect(openSet()).toBe('3');
  expect(reps()).toEqual([10, 8, 8, 8, 8]);
});

it('each exercise keeps its open set and its stack, until the app starts again', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  seedCard(app, 1, DEADLIFT.slug, EIGHTS);
  open();
  tapSlowly(SPREAD);
  tapSlowly(row(3));
  tapSlowly(SPREAD);
  tapSlowly(card(1));
  expect([isSpread(), openSet()]).toEqual([false, '1']);
  // A set done there does not move the one this exercise stands at.
  tapSlowly(Complete);
  tapSlowly(card(0));
  expect([isSpread(), openSet()]).toEqual([true, '4']);
  m.unmount();
  open();
  expect([isSpread(), openSet()]).toEqual([true, '4']);
  m.unmount();
  forgetWorkoutUi();
  open();
  expect(byTestId(card(1)).contains(byTestId(SET))).toBe(true);
  expect([isSpread(), openSet()]).toEqual([false, '2']);
});

it('an exercise that was left stands at its set even when the turn had led to it', () => {
  // The third set was done last, so the first exercise stands at the fourth; the second one waits.
  seedCard(app, 0, SQUAT.slug, EIGHTS, [0, 2]);
  seedCard(app, 1, DEADLIFT.slug, EIGHTS);
  open();
  expect(openSet()).toBe('4');
  tapSlowly(card(1));
  tapSlowly(Complete);
  tapSlowly(card(0));
  expect(openSet()).toBe('4');
});

it('the turn that comes to an exercise opens its set, not the one the user looked at', () => {
  seedCard(app, 0, SQUAT.slug, [[80, 8]]);
  seedCard(app, 1, DEADLIFT.slug, EIGHTS);
  open();
  tapSlowly(card(1));
  tapSlowly(SPREAD);
  tapSlowly(row(3));
  tapSlowly(card(0));
  tapSlowly(Complete);
  expect(byTestId(card(1)).contains(byTestId(SET))).toBe(true);
  expect(openSet()).toBe('1');
});

it('the open set is brought into view when the pages move it, and not when a number changes', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  const reveal = vi.fn();
  m = mount(
    <RevealContext value={reveal}>
      <WorkoutFeed workoutId={WORKOUT.id} onAdd={nothing} onMenu={nothing} />
    </RevealContext>,
  );
  tapSlowly(PART_TEST_ID.more(REPS));
  expect(reveal).not.toHaveBeenCalled();
  [SPREAD, FOLD, SPREAD, row(4)].forEach((id, taps) => {
    tapSlowly(id);
    expect(reveal).toHaveBeenCalledTimes(taps + 1);
  });
});

it('spreading and choosing read and write nothing, and render neither the other cards nor the clock', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  seedCard(app, 1, DEADLIFT.slug, EIGHTS);
  open();
  const { statements } = db;
  const before = statements();
  const rendersOf = (id: string) => {
    m.reset();
    tap(id);
    const renders = [...m.renders];
    later();
    return renders;
  };
  // The line of the maximum goes to another place on the card.
  const maximum = ['MaximumLine', 1];
  expect(rendersOf(SPREAD)).toEqual([['SetRow', 4], maximum]);
  expect(rendersOf(row(2))).toEqual([maximum]);
  expect(rendersOf(SPREAD)).toEqual([['SetRow', 4], maximum]);
  expect(rendersOf(FOLD)).toEqual([maximum]);
  expect(statements()).toBe(before);
});

it('a number changed among the spread sets renders its card, and none of the other rows', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  seedCard(app, 1, DEADLIFT.slug, EIGHTS);
  open();
  tapSlowly(SPREAD);
  m.reset();
  tap(PART_TEST_ID.more(REPS));
  expect([...m.renders]).toEqual([['WorkoutCard', 1]]);
});

it('spread and left, the screen leaves no subscription behind', () => {
  seedCard(app, 0, SQUAT.slug, EIGHTS);
  const alive = appStore.listenerCount();
  open();
  tapSlowly(SPREAD);
  expect(appStore.listenerCount()).toBeGreaterThan(alive);
  m.unmount();
  expect(appStore.listenerCount()).toBe(alive);
});
