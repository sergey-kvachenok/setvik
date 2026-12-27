import { useTimedSetZero } from '../hooks/use-timed-set-zero';

/** Beside the screens for as long as the app runs, whichever is open: it shows nothing. */
export const TimedSetEnd = () => {
  useTimedSetZero();
  return null;
};
