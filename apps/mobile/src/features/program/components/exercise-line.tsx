import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';

import { SignBox } from '@/components/ui';
import { LetterBox, useExerciseName } from '@/features/exercise-list';
import { TYPE_ICON, useExerciseField } from '@/features/library';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';

import { useExercisePlan } from '../hooks/use-exercise-plan';
import { NamedLine } from './named-line';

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
  const key = useAppStore((state) => selectExerciseKey(state, id)) ?? '';
  const name = useExerciseName(key);
  const type = useExerciseField(key, 'type');
  const plan = useExercisePlan(id);
  const said = [letter === null ? name : `${letter}. ${name}`, ...(plan === null ? [] : [plan])];
  return (
    <NamedLine
      testID={EXERCISE_LIST_TEST_ID.card(place)}
      accessibilityLabel={said.join(', ')}
      lead={
        letter !== null ? (
          <LetterBox letter={letter} />
        ) : type === undefined ? null : (
          <SignBox sign={TYPE_ICON[type]} />
        )
      }
      name={name}
      note={plan}
      isMember={letter !== null}
      onOpen={() => {
        onOpen(id);
      }}
      menuTestID={EXERCISE_LIST_TEST_ID.within(place, EXERCISE_LIST_TEST_ID.Menu)}
      onMenu={() => {
        onMenu(id);
      }}
    />
  );
});
