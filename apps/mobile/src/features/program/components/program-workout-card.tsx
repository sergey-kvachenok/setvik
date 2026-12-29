import { MESSAGE_KEY } from '@tally/shared/i18n';
import { PROGRAM_TEST_ID } from '@tally/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { DragHandle, UiText, useLiftedLook } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { NextBadge } from './next-badge';

type Props = { readonly id: string; readonly isLifted: boolean };

/**
 * A workout of a program (requirements 6.1): ⠿, «Следующая», its name and what is in it. What is in it comes
 * with its screen, so here it is empty, and a tap opens nothing.
 */
export const ProgramWorkoutCard = memo(function ProgramWorkoutCard({ id, isLifted }: Props) {
  useRenderProbe('ProgramWorkoutCard');
  const t = useMessages();
  const { colors, layout, radii } = useTheme().theme;
  const { card } = layout.program;
  const lifted = useLiftedLook();
  const workout = useAppStore(({ programWorkouts }) => programWorkouts[id]);
  if (workout === undefined) return null;
  const { name, isNext } = workout;
  const next = t(MESSAGE_KEY.ProgramWorkoutNext);
  const content = t(MESSAGE_KEY.ProgramWorkoutEmpty);
  return (
    <View style={{ paddingTop: card.over }}>
      <View
        // The lifted look may not take the handle to another view of the phone (SortableCell).
        collapsable={false}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: card.gap,
          paddingTop: card.top,
          paddingRight: card.right,
          paddingBottom: card.bottom,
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
        <View
          testID={PROGRAM_TEST_ID.workout(id)}
          accessible
          accessibilityLabel={[...(isNext ? [next] : []), name, content].join(', ')}
          style={{ flex: 1, minWidth: 0, gap: card.textGap }}
        >
          {isNext ? <NextBadge label={next} /> : null}
          <UiText size="item" weight="bold">
            {name}
          </UiText>
          <UiText size="column" weight="semiBold" tone="textSecondary">
            {content}
          </UiText>
        </View>
      </View>
    </View>
  );
});
