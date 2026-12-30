import { roundsLeftMessage } from '@setvik/shared/i18n';

import { SupersetHead } from '@/features/exercise-list';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectRoundsLeft } from '../lib/read-workout';

type Props = {
  /** The first exercise of the superset, and the place of that one. */
  readonly firstId: string;
  readonly place: number;
  /** Opens the superset by an exercise of it; null: it is open. */
  readonly onOpen: ((id: string) => void) | null;
};

/** The head of a superset of the running workout: how many rounds are left of it while some are. */
export const RoundsHead = ({ firstId, place, onOpen }: Props) => {
  const left = useAppStore((state) => selectRoundsLeft(state, firstId));
  const open = () => onOpen?.(firstId);
  return (
    <SupersetHead
      place={place}
      rounds={roundsLeftMessage(left)}
      onOpen={onOpen === null ? null : open}
    />
  );
};
