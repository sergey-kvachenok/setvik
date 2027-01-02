import type { SetField } from '@setvik/shared/exercise';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { NumberStepper } from '@/components/number-stepper';
import { ReadOnly, UiText, useIsReadOnly } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

import { useNameInUnit } from '../hooks/use-name-in-unit';
import type { SetFieldLook, ShownNumbers } from '../lib/set-fields';
import { DeleteSet } from './delete-set';
import { OpenFrame } from './open-frame';

type Props<L extends SetFieldLook> = {
  readonly set: ShownNumbers;
  /** What it is called: «Подход 2». */
  readonly title: string;
  readonly looks: readonly L[];
  /** False: the change was not made (NumberStepper). */
  readonly onChange: (look: L, value: number | null) => boolean;
  /** A number being typed (NumberStepper). */
  readonly onTyping?: (field: SetField, value: number | null | undefined) => void;
  /** Which numbers may not be emptied (NumberStepper); without it all may. */
  readonly isRequired?: (field: SetField) => boolean;
  /** Absent where the set may not be deleted. */
  readonly onRemove?: (() => void) | undefined;
  /** Its numbers are only looked at, until something else is over. */
  readonly isLocked?: boolean;
  /** Under the numbers, in the same frame. */
  readonly children?: ReactNode;
  readonly testID: string;
};

/** The open set of the list: «Подход N», «Удалить», and a row «− number +» for each number. */
export const OpenSet = <L extends SetFieldLook>({
  set,
  title,
  looks,
  onChange,
  onTyping,
  isRequired = () => false,
  onRemove,
  isLocked = false,
  children,
  testID,
}: Props<L>) => {
  const nameIn = useNameInUnit();
  const isReadOnly = useIsReadOnly();
  const { theme } = useTheme();
  const { hairline, setList } = theme.layout;
  const { open } = setList;
  const c = theme.colors;
  return (
    <OpenFrame
      testID={testID}
      style={{ paddingTop: open.top, paddingHorizontal: open.side, paddingBottom: open.bottom }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignContent: 'center',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: open.headMinHeight,
          borderBottomWidth: hairline,
          borderBottomColor: c.line,
        }}
      >
        <UiText size="caption" weight="bold" tone="textSecondary">
          {title}
        </UiText>
        {onRemove === undefined ? null : (
          <DeleteSet testID={testID} title={title} onPress={onRemove} />
        )}
      </View>
      <ReadOnly isReadOnly={isReadOnly || isLocked} keepsButtons={isLocked}>
        <View style={isLocked ? { opacity: theme.opacity.locked } : null}>
          {looks.map((look, at) => (
            <NumberStepper
              key={look.field}
              testID={`${testID}-${look.field}`}
              label={nameIn(look.label, look.unit)}
              rules={look.rules}
              value={set[look.field] ?? null}
              onChange={(value) => onChange(look, value)}
              {...(onTyping && {
                onTyping: (value: number | null | undefined) => {
                  onTyping(look.field, value);
                },
              })}
              isRequired={isRequired(look.field)}
              isLast={(children === undefined || isLocked) && at === looks.length - 1}
            />
          ))}
        </View>
      </ReadOnly>
      {children}
    </OpenFrame>
  );
};
