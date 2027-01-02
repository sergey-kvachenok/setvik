import { useState } from 'react';

import type { HistoryAnswer } from '@/lib/store/past-workouts';
import { useHistoryVersion } from '@/lib/store/use-app-store';

/**
 * What `read` finds in the history, read again when a workout of it may be another one (useHistoryVersion) and when `of`, what
 * it is asked about, changes; no other render reads.
 */
export const useHistoryRead = <T>(read: () => HistoryAnswer<T>, of = ''): HistoryAnswer<T> => {
  const version = useHistoryVersion();
  const [known, setKnown] = useState(() => ({ version, of, answer: read() }));
  if (known.version === version && known.of === of) return known.answer;
  const now = { version, of, answer: read() };
  setKnown(now);
  return now.answer;
};
