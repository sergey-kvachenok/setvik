import { COMMAND_KIND } from '@tally/shared/commands';
import { readAskedAbout } from '@tally/shared/workout';

import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { startRuntimeOnce } from '@/lib/runtime/start-runtime';
import { systemClock } from '@/lib/runtime/system-clock';
import { readAppState } from '@/lib/store/use-app-store';
import { applyGesture } from '@/lib/store/use-gesture';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';
import type { Answered } from '@/lib/workout-question/workout-question';

import { selectIsStillAsked } from '../lib/read-workout';
import { passZeros } from './pass-zeros';
import { tellQuestion } from './tell-question';

/** «Продолжить», if it still answers the question. */
const goOn = (text: string): void => {
  const about = readAskedAbout(text);
  const now = systemClock().toISOString();
  if (about === null || !readAppState((state) => selectIsStillAsked(state, about, now))) return;
  applyGesture({
    kind: COMMAND_KIND.ResumeWorkout,
    payload: (at) => ({ id: about.workoutId, resumedAt: at.now }),
  });
  // The rest it ended may have left its line, and there may be no screen to take that away (useTimerSignals).
  if (readAppState(({ currentTimer }) => currentTimer) === null) timerSignal?.stop();
};

/**
 * «Продолжить» of the notification (requirements 5.8), with the app open or closed: it runs without a screen, over
 * the runtime the screens have. What the timer did by itself is written first. Then the phone is told what to ask
 * now, which takes the notification away, also when an old button changed nothing. Without the database the
 * notification stays, to be tapped again.
 */
export const answerQuestion = async ({ about }: Answered): Promise<void> => {
  const started = await startRuntimeOnce();
  if (!started.ok) return;
  try {
    passZeros(applyGesture);
    goOn(about);
  } catch (error) {
    reportError(ERROR_KIND.Signal, 'the question was not answered', error);
  }
  await tellQuestion();
};
