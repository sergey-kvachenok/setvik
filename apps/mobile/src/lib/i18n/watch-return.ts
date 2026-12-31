import { watchActivity } from '../runtime/watch-activity';

/** Tells when the app comes back, for what the clock, the calendar and the settings of the phone may have changed by then. */
export const watchReturn = (onForeground: () => void): (() => void) =>
  watchActivity({ onForeground, onBackground: () => undefined });
