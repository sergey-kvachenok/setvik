import { useHistoryVersion } from './use-app-store';

/**
 * What a component shows of the remembered history: `read` is a reader of history-reader.ts, which asks the database once.
 * A delete or a correction of a past workout and its «Отменить» change no slice of the store, so the component follows the
 * history itself.
 */
export const useShownHistory = <T>(read: () => T): T => {
  useHistoryVersion();
  return read();
};
