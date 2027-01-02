import { dayMessage, formatNumber, MESSAGE_KEY, minutesMessage } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { wholeMinutes, type WorkoutDuration } from '@setvik/shared/workout';
import { useMemo } from 'react';

import { LineGraph } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';

import { placesByDay } from '../lib/places-by-day';

type Props = {
  /** Two or more, the earliest first. */
  readonly workouts: readonly WorkoutDuration[];
  /** Another text for another period. */
  readonly of: string;
  readonly today: string;
};

/** How long each workout took, over its days (requirements 7.1). */
export const DurationGraph = ({ workouts, of, today }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const locale = useLocale();
  const points = useMemo(() => {
    const places = placesByDay(workouts.map(({ localDay }) => localDay));
    return workouts.map(({ id, minutes }, index) => ({
      id,
      at: places[index] ?? 0,
      value: minutes,
    }));
  }, [workouts]);
  const dayOf = (workout?: WorkoutDuration) =>
    workout === undefined ? '' : format(dayMessage(workout.localDay, today));
  return (
    <LineGraph
      testID={HISTORY_TEST_ID.DurationGraph}
      label={t(MESSAGE_KEY.DurationByWorkouts)}
      points={points}
      of={of}
      unit={1}
      write={(minutes) => formatNumber(locale, wholeMinutes(minutes))}
      tell={(index) => ({
        value: format(minutesMessage(points[index]?.value ?? 0)),
        note: dayOf(workouts[index]),
      })}
      ends={[dayOf(workouts.at(0)), dayOf(workouts.at(-1))]}
    />
  );
};
