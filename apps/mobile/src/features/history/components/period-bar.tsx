import { MESSAGE_KEY, periodName } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID, PERIOD, type PeriodKind } from '@setvik/shared/model';
import { calendarYearOf, yearOf } from '@setvik/shared/workout';
import { View } from 'react-native';

import { Switch } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { choosePeriod, usePeriod } from '../hooks/progress-ui-store';
import { TurnedName } from './turned-name';

type Props = {
  readonly today: string;
  /** The day of the earliest record: no year before it is shown. */
  readonly firstDay: string;
};

/** Any choice of a period, the chosen one too, leads back to the year it is now. */
const choose = (kind: PeriodKind): void => {
  choosePeriod(kind === PERIOD.CalendarYear ? { kind, year: null } : { kind });
};

/** «‹ 2026 ›»: from the year of the first record to the one it is now. */
const Years = ({ year, today, firstDay }: Props & { readonly year: number }) => {
  const t = useMessages();
  const thisYear = yearOf(today);
  const turnTo = (next: number) => () => {
    choosePeriod({ kind: PERIOD.CalendarYear, year: next === thisYear ? null : next });
  };
  return (
    <TurnedName
      name={String(year)}
      testID={HISTORY_TEST_ID.Year}
      before={{
        testID: HISTORY_TEST_ID.YearBefore,
        label: t(MESSAGE_KEY.PeriodYearBefore),
        isLast: year <= yearOf(firstDay),
        onPress: turnTo(year - 1),
      }}
      after={{
        testID: HISTORY_TEST_ID.YearAfter,
        label: t(MESSAGE_KEY.PeriodYearAfter),
        isLast: year >= thisYear,
        onPress: turnTo(year + 1),
      }}
    />
  );
};

/** «Месяц | Год | 2026 | Всё время» (requirements 7.1): what the cards under it are of. */
export const PeriodBar = ({ today, firstDay }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { layout, touch } = useTheme().theme;
  const { gap, turned } = layout.history;
  const period = usePeriod();
  // The zone of an arrow of the year goes this far over it.
  const ofArrow = (touch.minDp - layout.iconButton.alone) / 2;
  return (
    <View style={{ gap }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Switch
          testID={HISTORY_TEST_ID.Period}
          label={t(MESSAGE_KEY.Period)}
          size="small"
          room={{ top: gap, bottom: gap + turned.top - ofArrow }}
          choices={Object.values(PERIOD).map((kind) => ({
            value: kind,
            label: format(periodName(kind, { period, today })),
          }))}
          selected={period.kind}
          onChoose={choose}
        />
      </View>
      {period.kind === PERIOD.CalendarYear ? (
        <Years year={calendarYearOf(period, today)} today={today} firstDay={firstDay} />
      ) : null}
    </View>
  );
};
