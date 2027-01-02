import {
  averageBeforeMessage,
  averageOverMessage,
  MESSAGE_KEY,
  minutesMessage,
  noGraphMessage,
  workoutCountMessage,
} from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { type Period, wholeMinutes } from '@setvik/shared/workout';
import { View } from 'react-native';

import { NO_NUMBER, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import type { PeriodDurations } from '@/lib/store/past-workouts';
import { useTheme } from '@/lib/theme/use-theme';

import { usePeriod } from '../hooks/progress-ui-store';
import { useDurations } from '../hooks/use-durations';
import { DurationGraph } from './duration-graph';
import { HistoryCard } from './history-card';
import { NotRead } from './not-read';

type AverageProps = PeriodDurations & { readonly period: Period; readonly today: string };

/** «48 мин», over what period it is the average, and what it was in the one before. */
const Average = ({ now, before, period, today }: AverageProps) => {
  const format = useFormatMessage();
  const { number } = useTheme().theme.layout.history;
  const { average } = now;
  const was = averageBeforeMessage(period, today, {
    now: average,
    before: before?.average ?? null,
  });
  return (
    <View style={{ alignItems: 'center', gap: number.gap, marginBottom: number.bottom }}>
      <UiText
        testID={HISTORY_TEST_ID.DurationAverage}
        size="mainNumber"
        weight="numbers"
        style={{ textAlign: 'center' }}
      >
        {average === null ? NO_NUMBER : format(minutesMessage(wholeMinutes(average)))}
      </UiText>
      <UiText size="small" weight="bold" tone="textSecondary" style={{ textAlign: 'center' }}>
        {format(averageOverMessage(period, today))}
      </UiText>
      {was === null ? null : (
        <UiText
          testID={HISTORY_TEST_ID.DurationBefore}
          size="small"
          weight="bold"
          tone="textSecondary"
          style={{ textAlign: 'center' }}
        >
          {format(was)}
        </UiText>
      )}
    </View>
  );
};

/** «Длительность» (requirements 7.1): how long the workouts of the period took, those it is known of. */
export const DurationCard = ({ today }: { readonly today: string }) => {
  const t = useMessages();
  const format = useFormatMessage();
  const period = usePeriod();
  const { read, of } = useDurations(period, today);
  const workouts = read.ok ? read.value.now.workouts : [];
  const noGraph = noGraphMessage(workouts.length);
  return (
    <HistoryCard
      testID={HISTORY_TEST_ID.Duration}
      title={t(MESSAGE_KEY.Duration)}
      count={read.ok ? format(workoutCountMessage(workouts.length)) : null}
      countTestID={HISTORY_TEST_ID.DurationCount}
    >
      {read.ok ? <Average {...read.value} period={period} today={today} /> : <NotRead />}
      {!read.ok ? null : noGraph === null ? (
        // Another period is another graph: no point of it is chosen.
        <DurationGraph key={of} workouts={workouts} today={today} />
      ) : (
        <UiText testID={HISTORY_TEST_ID.DurationNoGraph} size="caption" tone="textSecondary">
          {format(noGraph)}
        </UiText>
      )}
    </HistoryCard>
  );
};
