import {
  MS_PER_SECOND,
  SET_PREPARATION_SEC,
  SHORT_SIGNALS,
  SIGNAL,
  type Signal,
} from '../model/constants';
import { type CurrentTimer, isRestTimer, type RestTimer } from '../model/current-timer';
import { plannedEndOf, timedRunOf } from './timed-set';
import { type ChainStep, type RestRules, stepOfChain, type TimedCard } from './timer-chain';

// What the phone tells of a timer, and of all that follows it by itself (requirements 5.4 «Сигналы»). It is
// worked out at once to the end, since the app may be closed by then. Times are in ms of the phone's clock.

export type TimedSignal = { readonly at: number; readonly signal: Signal };

/** What runs. */
export const PHASE = {
  /** «Приготовьтесь». */
  Preparation: 'preparation',
  Set: 'set',
  /** A set past its plan in «До остановки». */
  OverPlan: 'over_plan',
  Rest: 'rest',
  /** A rest after which the next set begins by itself. */
  RestLeadingOn: 'rest_leading_on',
  RestOver: 'rest_over',
} as const;

type RunningPhase = {
  readonly from: number;
  readonly kind: (typeof PHASE)[keyof typeof PHASE];
  /** The 0 its time is counted to, or since. */
  readonly zeroAt: number;
  /** Of the set that runs, or of the one the rest follows, in its exercise. */
  readonly setNumber: number;
};
/** From `from` on; one without a kind: no timer runs. */
export type TimerPhase = RunningPhase | { readonly from: number; readonly kind: null };

export type TimerPlan = {
  readonly signals: readonly TimedSignal[];
  readonly phases: readonly TimerPhase[];
};

const numberOf = ({ sets }: Pick<TimedCard, 'sets'>, setId: string): number =>
  sets.findIndex(({ id }) => id === setId) + 1;

/** What one timer tells, up to its own 0. */
type OwnPlan = TimerPlan & { readonly zeroAt: number };

/** The short ones, one at each of the last seconds before a set starts, and the long one. */
const signalsOfStart = (startsAt: number): readonly TimedSignal[] => [
  ...Array.from({ length: SHORT_SIGNALS }, (_, place) => ({
    at: startsAt - (SHORT_SIGNALS - place) * MS_PER_SECOND,
    signal: SIGNAL.Short,
  })),
  { at: startsAt, signal: SIGNAL.Start },
];

const planOfRest = (
  { restEndsAt }: RestTimer,
  { from, setNumber, leadsOn }: { from: number; setNumber: number; leadsOn: boolean },
): OwnPlan => {
  const zeroAt = Date.parse(restEndsAt);
  const of = { zeroAt, setNumber };
  return leadsOn
    ? {
        zeroAt,
        signals: signalsOfStart(zeroAt),
        phases: [{ from, kind: PHASE.RestLeadingOn, ...of }],
      }
    : {
        zeroAt,
        signals: [{ at: zeroAt, signal: SIGNAL.End }],
        phases: [
          { from, kind: PHASE.Rest, ...of },
          { from: zeroAt, kind: PHASE.RestOver, ...of },
        ],
      };
};

/** Its start is told by what is before it: a rest, or the preparation (timerPlan). */
const planOfSet = (timer: CurrentTimer, of: TimedCard, next: ChainStep | null): OwnPlan | null => {
  const set = of.sets.find(({ id }) => id === timer.setId);
  const run = set && timedRunOf(timer, set, of.card);
  if (!run) return null;
  const from = Date.parse(run.startsAt);
  const zeroAt = Date.parse(plannedEndOf(run));
  // Without a rest between them the end of a set is the start of the next one, and has its long signal.
  const signal = next?.timer?.setStartsAt ? SIGNAL.Start : SIGNAL.End;
  const phase = { from, kind: PHASE.Set, zeroAt, setNumber: numberOf(of, timer.setId) };
  return {
    zeroAt,
    signals: [{ at: zeroAt, signal }],
    phases: next === null ? [phase, { ...phase, from: zeroAt, kind: PHASE.OverPlan }] : [phase],
  };
};

/** `from`: when the timer began. */
const planFrom = (
  { timer, sets }: ChainStep,
  from: number,
  { card, block, rules }: Omit<TimedCard, 'sets'> & { readonly rules: RestRules },
): TimerPlan => {
  const none: TimerPlan = { signals: [], phases: [{ from, kind: null }] };
  if (timer === null) return none;
  const of = { card, sets, block };
  const next = stepOfChain(timer, of, rules);
  const own = isRestTimer(timer)
    ? planOfRest(timer, {
        from,
        setNumber: numberOf(of, timer.setId),
        leadsOn: next !== null,
      })
    : planOfSet(timer, of, next);
  if (own === null) return none;
  if (next === null) return own;
  const then = planFrom(next, own.zeroAt, { card, block, rules });
  return {
    signals: [...own.signals, ...then.signals],
    phases: [...own.phases, ...then.phases],
  };
};

/** Every signal and every phase of the timer that runs, those that have passed too, in their order. */
export const timerPlan = (timer: CurrentTimer, of: TimedCard, rules: RestRules): TimerPlan => {
  const { signals, phases } = planFrom({ timer, sets: of.sets }, 0, {
    card: of.card,
    block: of.block,
    rules,
  });
  if (timer.setStartsAt === null) return { signals, phases };
  const zeroAt = Date.parse(timer.setStartsAt);
  const from = zeroAt - SET_PREPARATION_SEC * MS_PER_SECOND;
  const setNumber = numberOf(of, timer.setId);
  return {
    signals: [...signalsOfStart(zeroAt), ...signals],
    phases: [{ from, kind: PHASE.Preparation, zeroAt, setNumber }, ...phases],
  };
};
