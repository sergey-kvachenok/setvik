import { useRestSignal } from '../hooks/use-rest-signal';

/** Beside the screens for as long as the app runs, whichever is open: it shows nothing. */
export const RestSignal = () => {
  useRestSignal();
  return null;
};
