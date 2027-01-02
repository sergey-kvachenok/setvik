import type { WorkoutSummary } from '@setvik/shared/workout';
import { useState } from 'react';

import { HISTORY_PAGE, readHistoryPage } from '@/lib/store/past-workouts';
import { useHistoryVersion } from '@/lib/store/use-app-store';

type Pages = {
  readonly workouts: readonly WorkoutSummary[];
  /** There are more after them. */
  readonly hasMore: boolean;
  /** The next ones could not be read. */
  readonly isCut: boolean;
};
const NOTHING: Pages = { workouts: [], hasMore: false, isCut: false };

/** `count` more workouts after those of `shown`. */
const withMore = (shown: readonly WorkoutSummary[], count: number): Pages => {
  const page = readHistoryPage(shown.at(-1) ?? null, count);
  return page.ok
    ? { workouts: [...shown, ...page.value], hasMore: page.value.length === count, isCut: false }
    : { workouts: shown, hasMore: true, isCut: true };
};

/**
 * The list of all workouts as far as it was scrolled, while it is open: a page at first, and another one with each `more`. When
 * the history changes, as many as there were are read again, at once.
 */
export const useHistoryPages = (isOpen: boolean): Pages & { readonly more: () => void } => {
  const version = useHistoryVersion();
  const of = isOpen ? version : null;
  const [known, setKnown] = useState<{ readonly of: number | null; readonly pages: Pages }>({
    of: null,
    pages: NOTHING,
  });
  let { pages } = known;
  if (known.of !== of) {
    pages =
      of === null ? NOTHING : withMore([], Math.max(HISTORY_PAGE, known.pages.workouts.length));
    setKnown({ of, pages });
  }
  const more = () => {
    if (pages.hasMore) setKnown({ of, pages: withMore(pages.workouts, HISTORY_PAGE) });
  };
  return { ...pages, more };
};
