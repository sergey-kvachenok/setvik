import { TAB } from '@setvik/shared/model';
import type { WorkoutSummary } from '@setvik/shared/workout';
import { workoutsOfDay } from '@setvik/shared/workout';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useOnOtherTab } from '@/lib/navigation/use-on-other-tab';

/** The day whose sheet is open, and whether one of its workouts stands over the screen now. */
type OpenDay = { readonly day: string; readonly isOver: boolean };

/**
 * The sheet of a day with several workouts. A workout opened from it puts it away, and «Назад» from there brings it back
 * (requirements 7.1), with what the day has by then: when that is nothing, it is gone. Another tab forgets it.
 */
export const useDaySheet = (month: readonly WorkoutSummary[]) => {
  const [open, setOpen] = useState<OpenDay | null>(null);
  const close = useCallback(() => {
    setOpen(null);
  }, []);
  useOnOtherTab(TAB.Progress, close);
  useFocusEffect(
    useCallback(() => {
      setOpen((was) => was && { ...was, isOver: false });
      return () => undefined;
    }, []),
  );
  const workouts = open === null ? [] : workoutsOfDay(month, open.day);
  // An «Отменить» of the last delete does not bring it back.
  if (open !== null && workouts.length === 0) setOpen(null);
  return {
    sheet:
      open === null || open.isOver || workouts.length === 0 ? null : { day: open.day, workouts },
    show: (day: string) => {
      setOpen({ day, isOver: false });
    },
    /** One of its workouts opens over the screen. */
    leave: () => {
      setOpen((was) => was && { ...was, isOver: true });
    },
    close,
  };
};
