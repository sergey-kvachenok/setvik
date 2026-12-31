import {
  EXERCISE_LIST_TEST_ID,
  SIDES,
  TABLE_NAME,
  WORKOUT_TEST_ID,
  type WorkoutSet,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeSettings,
  makeWorkout,
  makeWorkoutSet,
  SQUAT,
  TEST_NOW,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PART_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// The dots of an exercise (requirements 5.2): one per working set, each in the place of its set.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { card } = EXERCISE_LIST_TEST_ID;
const { Set: SET, Foot, Rows, Dots } = WORKOUT_TEST_ID;
const SPREAD = PART_TEST_ID.toggle(Foot);
const dot = (index: number) => PART_TEST_ID.row(Dots, index);
const EIGHTS = Array.from({ length: 5 }, () => [80, 8] as const);
const { WorkoutExercises, WorkoutSets } = TABLE_NAME;

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, labels } = gesturesOn(() => m.container);
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const open = () => {
  m = mount(<WorkoutScreen />);
};
const openSet = () => /(?:Подход|Разминка) \d+/.exec(byTestId(SET).textContent)?.[0];
/** The dots as they are drawn, of the open card (each in its button) or of a closed row. */
const drawn = (place: number): readonly HTMLElement[] => {
  const buttons = find(EXERCISE_LIST_TEST_ID.within(place, Dots)) ?? find(Dots);
  if (buttons !== null && byTestId(card(place)).contains(buttons)) {
    return Array.from(buttons.children, (button) => button.firstElementChild as HTMLElement);
  }
  const row = byTestId(card(place)).querySelector('[aria-label^="сделан"]');
  return Array.from(row?.children ?? []) as HTMLElement[];
};
const areLime = (place: number) => drawn(place).map(({ style }) => style.backgroundColor !== '');
const areDiamonds = (place: number) =>
  drawn(place).map(({ style }) => style.transform.includes('rotate(45deg)'));
const patchSets = (patch: (set: WorkoutSet) => Partial<WorkoutSet>) => {
  app.seed({ [WorkoutSets]: app.rows(WorkoutSets).map((set) => ({ ...set, ...patch(set) })) });
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT));
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

it('each dot is in the place of its set: the first and the third are done, the first and the third are lime', () => {
  openCard(seedCard(app, 0, SQUAT.slug, EIGHTS, [0, 2]));
  seedCard(app, 1, DEADLIFT.slug, EIGHTS, [2]);
  open();
  expect(areLime(0)).toEqual([true, false, true, false, false]);
  expect(areLime(1)).toEqual([false, false, true, false, false]);
  expect([...areDiamonds(0), ...areDiamonds(1)]).not.toContain(true);
});

it('a set by the sides is a diamond: a done one by its numbers, one to do by the card, in a closed row too', () => {
  openCard(seedCard(app, 0, SQUAT.slug, EIGHTS.slice(2), [0]));
  const closed = seedCard(app, 1, DEADLIFT.slug, EIGHTS.slice(2), [0]);
  const byTheSides = { reps: null, repsLeft: 8, repsRight: 8 };
  app.seed({
    [WorkoutExercises]: app
      .rows(WorkoutExercises)
      .map((row) => (row.id === closed ? { ...row, sides: SIDES.Apart } : row)),
  });
  // Of the first exercise the done set alone is by the sides, of the second one all the others.
  patchSets(({ workoutExerciseId, doneAt }) =>
    (workoutExerciseId === closed) === (doneAt === null) ? byTheSides : {},
  );
  open();
  expect([areDiamonds(0), areDiamonds(1)]).toEqual([
    [true, false, false],
    [false, true, true],
  ]);
});

it('a tap on a dot of the open card opens its set, stacked again; each is named, and a closed row has no buttons', () => {
  openCard(seedCard(app, 0, SQUAT.slug, EIGHTS.slice(2), [0]));
  seedCard(app, 1, DEADLIFT.slug, EIGHTS.slice(2));
  open();
  expect(labels(`${Dots}-`)).toEqual(['Подход 1, сделан', 'Подход 2', 'Подход 3']);
  expect(byTestId(dot(0)).getAttribute('role')).toBe('button');
  expect(byTestId(card(1)).querySelector('[role="button"]')).toBeNull();
  tapSlowly(dot(2));
  expect(openSet()).toBe('Подход 3');
  tapSlowly(SPREAD);
  expect(find(Rows)).not.toBeNull();
  tapSlowly(dot(0));
  expect([openSet(), find(Rows)]).toEqual(['Подход 1', null]);
});

it('a warm-up has none, and the others open the sets they stand for', () => {
  const id = seedCard(app, 0, SQUAT.slug, EIGHTS.slice(3));
  app.seed({
    [WorkoutSets]: [
      makeWorkoutSet({
        id: testUuid(900),
        workoutExerciseId: id,
        isWarmUp: true,
        weight: 40,
        reps: 10,
      }),
    ],
  });
  open();
  expect(openSet()).toBe('Разминка 1');
  expect(labels(`${Dots}-`)).toEqual(['Подход 1', 'Подход 2']);
  // The first place of the card is the warm-up's.
  tapSlowly(dot(2));
  expect(openSet()).toBe('Подход 2');
});

it('in a superset a dot of an exercise that is spread beside the open one opens the exercise at that set', () => {
  const [first, second] = [SQUAT, DEADLIFT].map(({ slug }, place) =>
    seedCard(app, place, slug, EIGHTS.slice(2)),
  ) as [string, string];
  seedSuperset(app, [first, second]);
  openCard(first);
  open();
  tapSlowly(card(1));
  tapSlowly(PART_TEST_ID.row(EXERCISE_LIST_TEST_ID.within(1, Dots), 1));
  expect(byTestId(card(1)).contains(byTestId(SET))).toBe(true);
  expect(openSet()).toBe('Подход 2');
  expect(app.rows(WorkoutSets).find(({ id }) => id === setId(1, 1))?.doneAt).toBeNull();
  expect(labelOf(byTestId(dot(0)))).toBe('Подход 1');
});
