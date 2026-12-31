import { memo } from 'react';
import { View } from 'react-native';

import { Icon, UiText } from '@/components/ui';
import { useExerciseName } from '@/features/exercise-list';
import { TYPE_ICON, useExerciseField } from '@/features/library';
import { usePlannedSets } from '@/features/program';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

/** An exercise of the workout on «Сегодня»: what it is, and its sets in short, «5 × 100×5» (requirements 5.1). */
export const DayExercise = memo(function DayExercise({ id }: { readonly id: string }) {
  useRenderProbe('DayExercise');
  const { colors, layout } = useTheme().theme;
  const { iconGap, summaryMost } = layout.today.list;
  const key = useAppStore((state) => selectExerciseKey(state, id)) ?? '';
  const name = useExerciseName(key);
  const type = useExerciseField(key, 'type');
  const planned = usePlannedSets(id);
  return (
    <View
      accessible
      accessibilityLabel={planned === null ? name : `${name}, ${planned}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: iconGap }}
    >
      {type === undefined ? null : (
        <View>
          <Icon name={TYPE_ICON[type]} color={colors.textSecondary} size="end" />
        </View>
      )}
      <UiText weight="semiBold" style={{ flex: 1, minWidth: 0 }}>
        {name}
      </UiText>
      {planned === null ? null : (
        <UiText
          size="setLine"
          weight="heading"
          tone="textSecondary"
          style={{ maxWidth: summaryMost, textAlign: 'right' }}
        >
          {planned}
        </UiText>
      )}
    </View>
  );
});
