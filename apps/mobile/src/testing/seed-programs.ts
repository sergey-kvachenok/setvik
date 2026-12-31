import { type Program, TABLE_NAME, PROGRAM_STATUS } from '@setvik/shared/model';
import { makeProgram, makeProgramWorkouts, makeSettings, testUuid } from '@setvik/shared/testing';

import type { AppHarness } from './app-harness';

// Tests only: the two programs of the examples in requirements 6.1.

/** Active, of four workouts; the second one is the next. */
export const SPLIT: Program = makeProgram();
/** Of two workouts. */
export const FULL_BODY: Program = makeProgram({
  id: testUuid(400),
  name: 'Фулбади',
  position: 1,
  status: PROGRAM_STATUS.Idle,
});

const [SPLIT_IDS, FULL_BODY_IDS] = [[410, 411, 412, 413].map(testUuid), [420, 421].map(testUuid)];
export const SPLIT_WORKOUTS = makeProgramWorkouts(
  SPLIT.id,
  SPLIT_IDS,
  ['Ноги А', 'Верх А', 'Ноги Б', 'Верх Б'],
  1,
);
export const FULL_BODY_WORKOUTS = makeProgramWorkouts(FULL_BODY.id, FULL_BODY_IDS, [
  'Фулбади А',
  'Фулбади Б',
]);

/** `more`: programs after those two, without a workout. */
export const seedPrograms = (app: AppHarness, more: readonly Program[] = []): void => {
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Programs]: [SPLIT, FULL_BODY, ...more],
    [TABLE_NAME.ProgramWorkouts]: [...SPLIT_WORKOUTS, ...FULL_BODY_WORKOUTS],
  });
};
