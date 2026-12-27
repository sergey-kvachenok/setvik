import { ToastFloor } from '@/components/toast-floor';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useAppStore } from '@/lib/store/use-app-store';

import { useCardName } from '../hooks/use-card';
import { useOpenCard } from '../hooks/use-open-card';
import {
  selectIsTimedInSuperset,
  selectLeadsOn,
  selectRestBeganAt,
  selectRestingId,
  selectRunningRest,
} from '../lib/read-workout';
import { RestButtons } from './rest-buttons';
import { RunningRest } from './running-rest';

type Props = { readonly workoutId: string };

/** The bar under the exercises while a rest runs (requirements 5.3); without one there is nothing. */
export const RestBar = ({ workoutId }: Props) => {
  useRenderProbe('RestBar');
  const rest = useAppStore(selectRunningRest);
  const beganAt = useAppStore(selectRestBeganAt);
  const leadsOn = useAppStore(selectLeadsOn);
  const cardId = useAppStore(selectRestingId);
  const name = useCardName(cardId ?? '');
  const isAfterRound = useAppStore(selectIsTimedInSuperset);
  const open = useOpenCard(workoutId);
  if (rest === null || beganAt === null || cardId === null) return null;
  return (
    <ToastFloor>
      {/* The rest after another set begins with the time of its own. */}
      <RunningRest
        key={rest.setId}
        rest={rest}
        beganAt={beganAt}
        leadsOn={leadsOn}
        name={name}
        isAfterRound={isAfterRound}
        onOpen={() => {
          open(cardId);
        }}
      >
        <RestButtons setId={rest.setId} />
      </RunningRest>
    </ToastFloor>
  );
};
