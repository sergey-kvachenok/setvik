import { APP_ROUTES } from '@setvik/shared/model';
import { expect } from 'vitest';

import { WorkoutScreen } from '@/features/workout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { ScreenStack } from '@/testing/screen-stack';

import { HistoryScreen } from '../components/history-screen';
import { PastWorkoutScreen } from '../components/past-workout-screen';

// Tests only: «История» with the workout it opens over it, as in the tab «Прогресс», and the running one over both. `expo-router` is
// the mock of screen-stack.tsx.

const idIn = (path: string): string => {
  const id = path.split('/').at(-1) ?? '';
  expect(path).toBe(APP_ROUTES.pastWorkout(id));
  return id;
};

export const mountHistory = (): Mounted =>
  mountWithToasts(
    <ScreenStack
      first={<HistoryScreen />}
      next={(path) =>
        path === APP_ROUTES.workout() ? <WorkoutScreen /> : <PastWorkoutScreen id={idIn(path)} />
      }
    />,
  );
