import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import type { ReactElement } from 'react';

import { ICON, IconButton } from '@/components/ui';
import { CardTop } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';

import { OpenSetDots } from './open-set-dots';

type Props = {
  /** ⠿, or the letter it has in its superset. */
  readonly lead: ReactElement;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  readonly testIdOf: (part: string) => string;
  /** Opens a set, by its place. */
  readonly onOpenSet: (index: number) => void;
  readonly onMenu: () => void;
};

/** The first line of an exercise whose sets are shown: what leads it, its name with how far it is under it, and «⋯». */
export const OpenCardTitle = ({ lead, name, card, sets, testIdOf, onOpenSet, onMenu }: Props) => {
  const t = useMessages();
  return (
    <CardTop
      lead={lead}
      name={name}
      under={
        <OpenSetDots
          testID={testIdOf(WORKOUT_TEST_ID.Dots)}
          card={card}
          sets={sets}
          onOpen={onOpenSet}
        />
      }
      end={
        <IconButton
          testID={testIdOf(EXERCISE_LIST_TEST_ID.Menu)}
          icon={ICON.More}
          label={t(MESSAGE_KEY.MenuOpen)}
          onPress={onMenu}
        />
      }
    />
  );
};
