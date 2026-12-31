import { COMMAND_KIND } from '@setvik/shared/commands';
import { SQUAT, TEST_ID, TEST_NOW, testIsoAt, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { countingDb } from '../db/testing/counting-db';
import { openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { runningApp } from './testing/running-app';

// How much the gestures of a warm-up read and write (.claude/rules/state-model.md, "Proof proportional to the change").

const card = (at: number) => 1_000 + at * 10;

/** The statements of each gesture in a workout of so many exercises, each with a warm-up. */
const statementsWith = (cards: number) => {
  const db = countingDb(openSettingsDb());
  const h = runningApp(db);
  const counted = (gesture: () => unknown) => {
    db.reset();
    gesture();
    const statements = db.byOp();
    expectProjected(h);
    return statements;
  };
  const complete = (id: number) =>
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(id), doneAt: TEST_NOW });
  const warmUp = (at: number) =>
    h.run(COMMAND_KIND.AddWarmUp, {
      id: testUuid(card(at)),
      setIds: [testUuid(card(at) + 5), testUuid(card(at) + 6)],
    });
  for (let at = 0; at < cards; at += 1) h.add(card(at), SQUAT.slug, 3);
  const add = counted(() => warmUp(0));
  const passedOver = counted(() => complete(card(0) + 1));
  // No rest holds the other exercises up from here on.
  h.run(COMMAND_KIND.UpdateSettings, { restTimerEnabled: false });
  for (let at = 1; at < cards; at += 1) {
    warmUp(at);
    complete(card(at) + 6);
  }
  const finish = counted(() =>
    h.run(COMMAND_KIND.FinishWorkout, {
      id: TEST_ID.Workout,
      finishedAt: testIsoAt(9),
      isLeft: false,
      lineup: null,
    }),
  );
  return { add, passedOver, finish };
};

it('«+ Разминка», a «Готово» that passes it over and a finish run the same few, however many the exercises', () => {
  const few = statementsWith(2);
  expect(statementsWith(20)).toEqual(few);
});
