import { useMemo, useState } from 'react';

import { takeFocusedField } from '@/components/ui';

import { AT_THE_END, type EntryPlace, inSupersetWith, insteadOf } from '../lib/entry-place';

/** What is over a list of exercises: «⋯» of one of them, «Суперсет с…» of it, or the library for one of its places. */
export type ListSheet =
  | { readonly kind: 'menu' | 'superset'; readonly id: string }
  | { readonly kind: 'library'; readonly entry: EntryPlace }
  | null;

/**
 * The sheets of a list of exercises, one over another in turn. Each keeps the exercise it was opened for.
 * `hasPartners`, a stable function: whether the list has an exercise that one may be put in a superset with.
 */
export const useListSheets = (
  oneAtATime: (gesture: () => void) => void,
  hasPartners: (id: string) => boolean,
) => {
  const [sheet, setSheet] = useState<ListSheet>(null);
  const open = useMemo(() => {
    const show = (next: ListSheet) => {
      oneAtATime(() => {
        setSheet(next);
      });
    };
    return {
      /** «+ Упражнение». */
      add: () => {
        setSheet({ kind: 'library', entry: AT_THE_END });
      },
      openMenu: (id: string) => {
        oneAtATime(() => {
          if (takeFocusedField()) setSheet({ kind: 'menu', id });
        });
      },
      openReplace: (id: string) => {
        show({ kind: 'library', entry: insteadOf(id) });
      },
      /** With nothing else in the list to join, only the library has something (requirements 5.6). */
      openSuperset: (id: string) => {
        show(
          hasPartners(id)
            ? { kind: 'superset', id }
            : { kind: 'library', entry: inSupersetWith(id) },
        );
      },
      /** «+ Из библиотеки» of «Суперсет с…». */
      openPartners: (id: string) => {
        show({ kind: 'library', entry: inSupersetWith(id) });
      },
      close: () => {
        setSheet(null);
      },
    };
  }, [oneAtATime, hasPartners]);
  return { sheet, ...open };
};
