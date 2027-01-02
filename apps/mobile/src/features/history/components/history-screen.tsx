import { TAB, tabScreenTestId } from '@setvik/shared/model';
import { View } from 'react-native';

import { OneAtATimeContext, Screen, useOneAtATime } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useGuardOnReturn } from '@/lib/navigation/use-guard-on-return';
import { TAB_TITLE } from '@/lib/navigation/tab-titles';
import { readHistorySpan } from '@/lib/store/past-workouts';
import { useTheme } from '@/lib/theme/use-theme';

import { useHistoryRead } from '../hooks/use-history-read';
import { HistoryBody } from './history-body';
import { NoHistory } from './no-history';
import { NotRead } from './not-read';

/** The tab «Прогресс»: «История» (requirements 7.1), or that there is none yet, or that it could not be read. */
export const HistoryScreen = () => {
  const t = useMessages();
  const { content } = useTheme().theme.layout;
  // A second fast tap would fall on what came under the finger.
  const oneAtATime = useOneAtATime();
  useGuardOnReturn(oneAtATime);
  const span = useHistoryRead(readHistorySpan);
  const firstDay = span.ok ? span.value.firstDay : null;
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen testID={tabScreenTestId(TAB.Progress)} title={t(TAB_TITLE[TAB.Progress])}>
        {span.ok && firstDay !== null ? (
          <HistoryBody count={span.value.count} firstDay={firstDay} />
        ) : (
          <View style={{ paddingTop: content.top, paddingHorizontal: content.side }}>
            {span.ok ? <NoHistory /> : <NotRead />}
          </View>
        )}
      </Screen>
    </OneAtATimeContext>
  );
};
