import { MESSAGE_KEY, programWorkoutMessage } from '@setvik/shared/i18n';
import { exerciseKeyOf, PROGRAM_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { DragHandle, Icon, ICON, TapArea, UiText, useLiftedLook } from '@/components/ui';
import { useExerciseNames } from '@/features/exercise-list';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { readExercises } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { NextBadge } from './next-badge';

type Props = {
  readonly id: string;
  readonly isLifted: boolean;
  readonly onOpen: (id: string) => void;
};

/**
 * A workout of a program (requirements 6.1): ⠿, «Следующая», its name and what is in it; a tap opens it.
 */
export const ProgramWorkoutCard = memo(function ProgramWorkoutCard({
  id,
  isLifted,
  onOpen,
}: Props) {
  useRenderProbe('ProgramWorkoutCard');
  const t = useMessages();
  const format = useFormatMessage();
  const { colors, layout, radii } = useTheme().theme;
  const { card } = layout.program;
  const lifted = useLiftedLook();
  const workout = useAppStore(({ programWorkouts }) => programWorkouts[id]);
  const names = useExerciseNames((state) => readExercises(state, id).map(exerciseKeyOf));
  if (workout === undefined) return null;
  const { name, isNext } = workout;
  const next = t(MESSAGE_KEY.ProgramWorkoutNext);
  const content = format(programWorkoutMessage(names));
  return (
    <View style={{ paddingTop: card.over }}>
      <View
        // The lifted look may not take the handle to another view of the phone (SortableCell).
        collapsable={false}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: card.gap,
          paddingLeft: card.left,
          borderWidth: layout.border,
          borderColor: isLifted ? colors.text : colors.line,
          borderRadius: radii.tile,
          ...(isLifted && lifted),
        }}
      >
        <DragHandle
          testID={PROGRAM_TEST_ID.handle(id)}
          label={t(MESSAGE_KEY.Drag)}
          gap={card.gap}
        />
        <TapArea
          testID={PROGRAM_TEST_ID.workout(id)}
          accessibilityLabel={[...(isNext ? [next] : []), name, content].join(', ')}
          onPress={() => {
            onOpen(id);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: card.gap,
            paddingTop: card.top,
            paddingRight: card.right,
            paddingBottom: card.bottom,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: card.textGap }}>
            {isNext ? <NextBadge label={next} /> : null}
            <UiText size="item" weight="bold">
              {name}
            </UiText>
            <UiText size="column" weight="semiBold" tone="textSecondary">
              {content}
            </UiText>
          </View>
          <Icon name={ICON.Forward} color={colors.textSecondary} size="end" />
        </TapArea>
      </View>
    </View>
  );
});
