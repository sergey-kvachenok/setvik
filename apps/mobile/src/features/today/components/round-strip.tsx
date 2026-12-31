import type { ProgramWorkout } from '@setvik/shared/model';
import { ROUND_PLACE, roundPlacesOf } from '@setvik/shared/program';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { RoundSegment } from './round-segment';

type Props = {
  readonly workouts: readonly ProgramWorkout[];
  readonly shownId: string;
  readonly onChoose: (id: string) => void;
};

/** The round of the program that goes on: its workouts in their order, any of which may be chosen for today. */
export const RoundStrip = ({ workouts, shownId, onChoose }: Props) => {
  const { gap } = useTheme().theme.layout.today.strip;
  const places = roundPlacesOf(workouts);
  return (
    <View style={{ flexDirection: 'row', gap }}>
      {workouts.map(({ id, name }, at) => (
        <RoundSegment
          key={id}
          id={id}
          name={name}
          place={places[at] ?? ROUND_PLACE.Ahead}
          isShown={id === shownId}
          onChoose={onChoose}
        />
      ))}
    </View>
  );
};
