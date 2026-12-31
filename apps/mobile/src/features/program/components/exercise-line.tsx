import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { ICON, IconButton, SignBox, TapArea, UiText } from '@/components/ui';
import { LetterBox, useExerciseName } from '@/features/exercise-list';
import { TYPE_ICON, useExerciseField } from '@/features/library';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useExercisePlan } from '../hooks/use-exercise-plan';

type Props = {
  readonly id: string;
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
  /** Its letter in its superset, in the place of the icon of its type; null: it stands alone. */
  readonly letter: string | null;
  readonly onOpen: (id: string) => void;
  readonly onMenu: (id: string) => void;
};

/** An exercise of a program workout: its sign, its name and what is planned of it, which open its settings there, and «⋯» (requirements 6.2). */
export const ExerciseLine = memo(function ExerciseLine({
  id,
  place,
  letter,
  onOpen,
  onMenu,
}: Props) {
  useRenderProbe('ExerciseLine');
  const t = useMessages();
  const { line } = useTheme().theme.layout.program;
  const key = useAppStore((state) => selectExerciseKey(state, id)) ?? '';
  const name = useExerciseName(key);
  const type = useExerciseField(key, 'type');
  const plan = useExercisePlan(id);
  const said = [letter === null ? name : `${letter}. ${name}`, ...(plan === null ? [] : [plan])];
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: line.gap,
        paddingRight: line.right,
      }}
    >
      <TapArea
        testID={EXERCISE_LIST_TEST_ID.card(place)}
        accessibilityLabel={said.join(', ')}
        onPress={() => {
          onOpen(id);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: line.gap,
          minHeight: letter === null ? line.minHeight : line.memberMinHeight,
          paddingVertical: line.vertical,
        }}
      >
        {letter === null ? (
          type === undefined ? null : (
            <SignBox sign={TYPE_ICON[type]} />
          )
        ) : (
          <LetterBox letter={letter} />
        )}
        <View style={{ flex: 1, minWidth: 0, gap: line.textGap }}>
          <UiText size="item" weight="bold">
            {name}
          </UiText>
          {plan === null ? null : (
            <UiText size="caption" tone="textSecondary">
              {plan}
            </UiText>
          )}
        </View>
      </TapArea>
      <IconButton
        testID={EXERCISE_LIST_TEST_ID.within(place, EXERCISE_LIST_TEST_ID.Menu)}
        icon={ICON.More}
        label={`${t(MESSAGE_KEY.MenuOpen)}, ${name}`}
        onPress={() => {
          onMenu(id);
        }}
      />
    </View>
  );
});
