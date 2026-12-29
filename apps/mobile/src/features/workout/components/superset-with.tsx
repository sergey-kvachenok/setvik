import { SupersetSheet } from '@/features/exercise-list';

import { useCardKey } from '../hooks/use-card';
import { usePartners } from '../hooks/use-partners';
import { useSupersetGestures } from '../hooks/use-superset-gestures';

type Props = {
  readonly workoutId: string;
  readonly cardId: string;
  readonly onClose: () => void;
  /** «+ Из библиотеки»: the sheet of the library comes in the place of this one. */
  readonly onLibrary: (cardId: string) => void;
};

/** «Суперсет с…» of an exercise of the running workout. */
export const SupersetWith = ({ workoutId, cardId, onClose, onLibrary }: Props) => {
  const { join } = useSupersetGestures(workoutId);
  return (
    <SupersetSheet
      exerciseKey={useCardKey(cardId)}
      partners={usePartners(cardId)}
      onClose={onClose}
      onJoin={(partnerId) => {
        join(cardId, partnerId);
      }}
      onLibrary={() => {
        onLibrary(cardId);
      }}
    />
  );
};
