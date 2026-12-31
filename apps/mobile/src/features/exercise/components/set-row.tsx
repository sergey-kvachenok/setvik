import type { SetField } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { SIDE_FIELDS } from '@setvik/shared/model';
import { memo } from 'react';

import { FittedNumber, NO_NUMBER, TapArea, UiText } from '@/components/ui';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useTheme } from '@/lib/theme/use-theme';

import { useNameInUnit } from '../hooks/use-name-in-unit';
import { useSetTitle } from '../hooks/use-set-title';
import type { ListedSet, SetFieldLook } from '../lib/set-fields';
import { sidesInLine } from '../lib/set-text';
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
  /** Its sides stand in one column, as other sets of the list have one number. */
  readonly areSidesJoined: boolean;
  readonly isDone: boolean;
  readonly onOpen: (index: number) => void;
  readonly testID: string;
};

type Cell = {
  readonly field: SetField;
  readonly name: string;
  readonly text: string;
  readonly isEmpty: boolean;
};

const [LEFT, RIGHT] = SIDE_FIELDS;

/** The sides in one cell: «5/5», equal ones too (requirements «5.2б»). */
const withSidesJoined = (cells: readonly Cell[]): readonly Cell[] => {
  const right = cells.find(({ field }) => field === RIGHT)?.text ?? NO_NUMBER;
  return cells
    .filter(({ field }) => field !== RIGHT)
    .map((cell) => (cell.field === LEFT ? { ...cell, text: sidesInLine(cell.text, right) } : cell));
};

/** A set of the list that is not open: its number, or the mark of a warm-up, and its numbers. A tap opens it. */
export const SetRow = memo(function SetRow({
  set,
  index,
  isWarmUp,
  number,
  looks,
  areSidesJoined,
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
  const values = looks.map(({ field, label, unit, rules }): Cell => {
    const value = set[field] ?? null;
    return {
      field,
      name: nameIn(label, unit),
      text: value === null ? NO_NUMBER : rules.kind.format(locale, value),
      isEmpty: value === null,
    };
  });
  const cells = areSidesJoined ? withSidesJoined(values) : values;
  const said = `${titleOf({ isWarmUp, number }, isDone)}: ${values.map(({ name, text }) => `${name} ${text}`).join('; ')}`;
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
        cells={cells.map(({ field, text, isEmpty }) => (
          <FittedNumber
            key={field}
            text={text}
            tone={isDone || isWarmUp || isEmpty ? 'textSecondary' : 'text'}
          />
        ))}
        end={isDone ? <SetCheck /> : null}
      />
    </TapArea>
  );
});
