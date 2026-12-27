import { useTimerZero } from '../hooks/use-timer-zero';

/** Beside the screens for as long as the app runs, whichever is open: it shows nothing. */
export const TimerZero = () => {
  useTimerZero();
  return null;
};
