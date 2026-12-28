import { AppRegistry } from 'react-native';

import { ANSWER_TASK } from '../lib/question';
import { answerQuestion } from './answer-question';

/** What the button that needs no screen runs, by the name the phone is told; the app may not run then. */
export const registerAnswer = (): void => {
  AppRegistry.registerHeadlessTask(ANSWER_TASK, () => answerQuestion);
};
