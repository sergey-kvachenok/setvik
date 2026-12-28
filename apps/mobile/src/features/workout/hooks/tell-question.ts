import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { systemClock } from '@/lib/runtime/system-clock';
import { selectIsRead } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';
import { workoutQuestion } from '@/lib/workout-question/workout-question-module';

import { readQuestion } from '../lib/question';
import { selectIsZeroUnwritten } from '../lib/read-workout';

/**
 * Tells the phone's own code what to ask of the running workout, by what is written; until the rows are read, and
 * while a 0 waits to be written, it says nothing, so what was told before stands. A failure is reported and fails
 * no gesture.
 */
export const tellQuestion = async (): Promise<void> => {
  const now = systemClock().getTime();
  const isKnown = readAppState(
    (state) => selectIsRead(state) && !selectIsZeroUnwritten(state, now),
  );
  if (workoutQuestion === null || !isKnown) return;
  try {
    const question = readAppState(readQuestion);
    await (question === null ? workoutQuestion.stop() : workoutQuestion.follow(question));
  } catch (error) {
    reportError(ERROR_KIND.Signal, 'the phone was not told of the question', error);
  }
};
