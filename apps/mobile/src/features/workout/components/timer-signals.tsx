import { useTimerSignals } from '../hooks/use-timer-signals';

/** Beside the screens for as long as the app runs, whichever is open: it shows nothing. */
export const TimerSignals = () => {
  useTimerSignals();
  return null;
};
