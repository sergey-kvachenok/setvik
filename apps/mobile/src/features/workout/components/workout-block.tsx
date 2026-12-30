import { isSuperset } from '@setvik/shared/workout';
import type { ComponentProps } from 'react';

import { SupersetCard } from './superset-card';
import { WorkoutCard } from './workout-card';

/** As those of a superset; `openId` is the open exercise of the workout, also when it is none of these. */
type Props = ComponentProps<typeof SupersetCard>;

/** What stands in the feed of a workout as one: an exercise, or a superset. */
export const WorkoutBlock = ({ ids, workoutId, openId, ...rest }: Props) => {
  const [id = ''] = ids;
  if (!isSuperset(ids)) return <WorkoutCard id={id} isOpen={id === openId} {...rest} />;
  return (
    <SupersetCard
      ids={ids}
      workoutId={workoutId}
      // Another exercise that opens does not draw it again.
      openId={openId !== null && ids.includes(openId) ? openId : null}
      {...rest}
    />
  );
};
