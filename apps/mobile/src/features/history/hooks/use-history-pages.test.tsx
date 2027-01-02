import { TABLE_NAME } from '@setvik/shared/model';
import { makeHistory, pastWorkoutId, testIsoAt } from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { createSqliteReadModel } from '@/lib/db/sqlite-read-model';
import { countingDb } from '@/lib/db/testing/counting-db';
import { registerHistory } from '@/lib/store/history-reader';
import { HISTORY_PAGE } from '@/lib/store/past-workouts';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { COMMAND_KIND } from '@setvik/shared/commands';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';

import { useHistoryPages } from './use-history-pages';

// A long history is read a page at a time (requirements 7.1).

const COUNT = 2 * HISTORY_PAGE + 5;
/** The one at `at` of the list, the last workout first. */
const idAt = (at: number) => pastWorkoutId(at);

const db = countingDb(openSettingsDb());
let app: AppHarness;
let m: Mounted;
const Probe = ({ isOpen }: { readonly isOpen: boolean }) => {
  const { workouts, isCut, more } = useHistoryPages(isOpen);
  return (
    <button onClick={more} data-cut={isCut}>
      {workouts.map(({ id }) => id).join()}
    </button>
  );
};
const show = (isOpen = true) => {
  m = mount(<Probe isOpen={isOpen} />);
};
const probe = (): HTMLElement => {
  const button = m.container.querySelector('button');
  if (button === null) throw new Error('not mounted');
  return button;
};
const isCut = () => probe().dataset.cut === 'true';
const more = () => {
  act(() => {
    probe().click();
  });
};
const seen = () => (probe().textContent || undefined)?.split(',') ?? [];
const first = (count: number) => Array.from({ length: count }, (_, at) => idAt(at));

beforeEach(() => {
  app = startAppHarness(undefined, db);
  app.seed(
    makeHistory(
      Array.from({ length: COUNT }, (_, at) => ({
        workout: { startedAt: testIsoAt(-at * 60), finishedAt: testIsoAt(0) },
        cards: [],
      })),
    ),
  );
  registerHistory(createSqliteReadModel(db));
  db.reset();
});
afterEach(() => {
  m.unmount();
  for (const { id } of app.rows(TABLE_NAME.Workouts)) {
    app.dispatch({ kind: COMMAND_KIND.DeleteWorkout, payload: { id } });
  }
  app.stop();
});

it('a folded list reads nothing', () => {
  show(false);
  expect(seen()).toEqual([]);
  expect(db.statements()).toBe(0);
});

it('reads a page at a time, and nothing after the last one', () => {
  show();
  expect(seen()).toEqual(first(HISTORY_PAGE));
  const ofOne = db.statements();
  more();
  expect(seen()).toEqual(first(2 * HISTORY_PAGE));
  expect(db.statements()).toBe(2 * ofOne);
  more();
  expect(seen()).toEqual(first(COUNT));
  db.reset();
  more();
  expect(db.statements()).toBe(0);
});

it('a change of the history reads all that was shown again at once, and it still goes on', () => {
  show();
  more();
  db.reset();
  act(() => {
    app.dispatch({ kind: COMMAND_KIND.DeleteWorkout, payload: { id: idAt(3) } });
  });
  const left = first(COUNT).filter((id) => id !== idAt(3));
  expect(seen()).toEqual(left.slice(0, 2 * HISTORY_PAGE));
  more();
  expect(seen()).toEqual(left);
});

it('a page that is not read is said, what is shown stays, and the next try goes on', () => {
  show();
  const model = createSqliteReadModel(db);
  let isBroken = true;
  const getWorkoutsAfter: typeof model.getWorkoutsAfter = (...asked) => {
    if (isBroken) throw new Error('disk I/O error');
    return model.getWorkoutsAfter(...asked);
  };
  isBroken = false;
  act(() => {
    registerHistory({ ...model, getWorkoutsAfter });
  });
  isBroken = true;
  more();
  expect([seen(), isCut()]).toEqual([first(HISTORY_PAGE), true]);
  isBroken = false;
  more();
  expect([seen(), isCut()]).toEqual([first(2 * HISTORY_PAGE), false]);
});
