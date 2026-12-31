import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { memo } from 'react';

import { FittedNumber, NO_NUMBER, TapArea, UiText } from '@/components/ui';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useTheme } from '@/lib/theme/use-theme';

import { useNameInUnit } from '../hooks/use-name-in-unit';
import { useSetTitle } from '../hooks/use-set-title';
import type { ListedSet, SetFieldLook } from '../lib/set-fields';
import { SetCheck } from './set-check';
import { SetColumns } from './set-columns';

type Props = {
  readonly set: ListedSet;
  /** Its place in the list. */
  readonly index: number;
  readonly isWarmUp: boolean;
  /** Among those of its kind. */
  readonly number: number;
  readonly looks: readonly SetFieldLook[];
  readonly isDone: boolean;
  readonly onOpen: (index: number) => void;
  readonly testID: string;
};

/** A set of the list that is not open: its number, or the mark of a warm-up, and its numbers. A tap opens it. */
export const SetRow = memo(function SetRow({
  set,
  index,
  isWarmUp,
  number,
  looks,
  isDone,
  onOpen,
  testID,
}: Props) {
  useRenderProbe('SetRow');
  const t = useMessages();
  const titleOf = useSetTitle();
  const nameIn = useNameInUnit();
  const locale = useLocale();
  const { theme } = useTheme();
  const { setList, hairline } = theme.layout;
  const c = theme.colors;
  const values = looks.map(({ field, label, unit, rules }) => {
    const value = set[field] ?? null;
    return {
      name: nameIn(label, unit),
      text: value === null ? null : rules.kind.format(locale, value),
    };
  });
  const said = `${titleOf({ isWarmUp, number }, isDone)}: ${values.map(({ name, text }) => `${name} ${text ?? NO_NUMBER}`).join('; ')}`;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={said}
      accessibilityState={{ expanded: false }}
      onPress={() => {
        onOpen(index);
      }}
      style={{
        borderBottomWidth: hairline,
        borderBottomColor: c.line,
        backgroundColor: isDone ? c.surface : undefined,
      }}
    >
      <SetColumns
        minHeight={setList.rowMinHeight - hairline}
        first={
          <UiText size="caption" weight="bold" tone="textSecondary">
            {isWarmUp ? t(MESSAGE_KEY.WarmUpMark) : String(number)}
          </UiText>
        }
        cells={values.map(({ name, text }) => (
          <FittedNumber
            key={name}
            text={text ?? NO_NUMBER}
            tone={isDone || isWarmUp || text === null ? 'textSecondary' : 'text'}
          />
        ))}
        end={isDone ? <SetCheck /> : null}
      />
    </TapArea>
  );
});
