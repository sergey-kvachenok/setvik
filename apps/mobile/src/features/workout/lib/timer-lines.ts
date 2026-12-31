import {
  MESSAGE_KEY,
  type MessageRef,
  runningRestMessage,
  setOfCountMessage,
} from '@setvik/shared/i18n';
import { PHASE, type TimerPhase } from '@setvik/shared/workout';

import type { FollowedLine } from '@/lib/timer-signal/timer-signal';

type Texts = {
  readonly format: (message: MessageRef) => string;
  /** Of the exercise. */
  readonly name: string;
  /** How many sets it has. */
  readonly count: number;
  /** The rest is the one after a round of its superset. */
  readonly isAfterRound: boolean;
};

const messageOf = (
  phase: Exclude<TimerPhase, { kind: null }>,
  { name, count, isAfterRound }: Texts,
): MessageRef => {
  switch (phase.kind) {
    case PHASE.Preparation:
      return { key: MESSAGE_KEY.TimerGetReady };
    case PHASE.Set:
    case PHASE.OverPlan:
      // A warm-up has no time, so none of them runs.
      return setOfCountMessage({ isWarmUp: false, number: phase.setNumber, count });
    case PHASE.Rest:
      return runningRestMessage(name, isAfterRound);
    case PHASE.RestLeadingOn:
      return { key: MESSAGE_KEY.WorkoutNextSetIn };
    case PHASE.RestOver:
      return { key: MESSAGE_KEY.WorkoutRestOver };
  }
};

/** What the line among the notifications says from `now` on, in the words of the screen. */
export const timerLines = (
  phases: readonly TimerPhase[],
  now: number,
  texts: Texts,
): readonly FollowedLine[] => {
  const begun = phases.filter(({ from }) => from <= now).length;
  return phases.slice(Math.max(begun - 1, 0)).map((phase) =>
    phase.kind === null
      ? { from: phase.from, text: null, zeroAt: null }
      : {
          from: phase.from,
          text: texts.format(messageOf(phase, texts)),
          zeroAt: phase.kind === PHASE.RestOver ? null : phase.zeroAt,
        },
  );
};
