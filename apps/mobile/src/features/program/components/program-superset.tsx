import { MESSAGE_KEY, roundsMessage, supersetLetter } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { type BlockIds, CardFrame, SupersetHead } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { selectRounds } from '../lib/read-program-workout';
import { ExerciseLine } from './exercise-line';

type Props = {
  /** Its exercises in the order of a round. */
  readonly ids: BlockIds;
  /** Of the first of them in the workout. */
  readonly place: number;
  readonly isLifted: boolean;
  readonly onOpen: (id: string) => void;
  readonly onMenu: (id: string) => void;
};

/** Exercises of a program workout that are done in turns: «СУПЕРСЕТ», «3 круга» and a line of each (requirements 5.6). */
export const ProgramSuperset = ({ ids, place, isLifted, onOpen, onMenu }: Props) => {
  const t = useMessages();
  const { member } = useTheme().theme.layout.program;
  const rounds = useAppStore((state) => selectRounds(state, ids));
  return (
    <CardFrame testID={EXERCISE_LIST_TEST_ID.superset(place)} edge="superset" isLifted={isLifted}>
      <SupersetHead place={place} rounds={roundsMessage(rounds)} onOpen={null} />
      <View style={{ paddingLeft: member.left, paddingBottom: member.bottom }}>
        {ids.map((id, index) => (
          <ExerciseLine
            key={id}
            id={id}
            place={place + index}
            letter={supersetLetter(t(MESSAGE_KEY.SupersetLetters), index)}
            onOpen={onOpen}
            onMenu={onMenu}
          />
        ))}
      </View>
    </CardFrame>
  );
};
