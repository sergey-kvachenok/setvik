import { useForgottenQuestion } from '../hooks/use-forgotten-question';

/** Beside the screens for as long as the app runs, whichever is open: it shows nothing. */
export const ForgottenQuestion = () => {
  useForgottenQuestion();
  return null;
};
