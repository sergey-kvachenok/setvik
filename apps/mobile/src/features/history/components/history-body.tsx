import { APP_ROUTES } from '@setvik/shared/model';
import { monthOf, workoutsOfDay } from '@setvik/shared/workout';
import { router } from 'expo-router';
import { useCallback, useContext, useState } from 'react';
import { View } from 'react-native';

import { OneAtATimeContext } from '@/components/ui';
import { useToday } from '@/lib/i18n/use-today';
import { readHistoryMonth } from '@/lib/store/past-workouts';
import { useTheme } from '@/lib/theme/use-theme';

import { useDaySheet } from '../hooks/use-day-sheet';
import { useHistoryRead } from '../hooks/use-history-read';
import { CalendarCard } from './calendar-card';
import { DaySheet } from './day-sheet';
import { DurationCard } from './duration-card';
import { HistoryList } from './history-list';
import { PeriodBar } from './period-bar';

const NOTHING = [] as const;

type Props = {
  /** How many workouts there are, and the day of the earliest one. */
  readonly count: number;
  readonly firstDay: string;
};

const openWorkout = (id: string): void => {
  router.push(APP_ROUTES.pastWorkout(id));
};

/** The calendar, the period with what it is of, and the list of a history that has a workout. */
export const HistoryBody = ({ count, firstDay }: Props) => {
  const { today } = useToday();
  const { layout } = useTheme().theme;
  const oneAtATime = useContext(OneAtATimeContext);
  // Null: the one it is now, in the next month too.
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? monthOf(today);
  const read = useHistoryRead(() => readHistoryMonth(month), month);
  const workouts = read.ok ? read.value : NOTHING;
  const { sheet, show, leave, close } = useDaySheet(workouts);
  const open = useCallback(
    (id: string) => {
      oneAtATime(() => {
        openWorkout(id);
      });
    },
    [oneAtATime],
  );
  const onDay = (day: string) => {
    const [first, ...others] = workoutsOfDay(workouts, day);
    if (others.length > 0)
      oneAtATime(() => {
        show(day);
      });
    else if (first !== undefined) open(first.id);
  };
  return (
    <>
      <HistoryList
        header={
          <View style={{ gap: layout.history.gap }}>
            <CalendarCard
              month={month}
              today={today}
              firstDay={firstDay}
              workouts={read.ok ? read.value : null}
              onMonth={(next) => {
                setChosen(next === monthOf(today) ? null : next);
              }}
              onDay={onDay}
            />
            <PeriodBar today={today} firstDay={firstDay} />
            <DurationCard today={today} />
          </View>
        }
        count={count}
        today={today}
        onOpen={open}
      />
      {sheet === null ? null : (
        <DaySheet
          day={sheet.day}
          today={today}
          workouts={sheet.workouts}
          // The second tap of a double one that has just led here opens nothing, so the sheet stays, and closes nothing.
          onOpen={(id) => {
            oneAtATime(() => {
              leave();
              openWorkout(id);
            });
          }}
          onClose={() => {
            oneAtATime(close);
          }}
        />
      )}
    </>
  );
};
