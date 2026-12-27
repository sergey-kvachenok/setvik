import { TIMER_SIGNAL, type UserSettings } from '@tally/shared/model';

// The signals of the timer and the line of the rest, which the native code of this app plays and holds
// (decisions/workout-screen.md, "How the end of a rest is signalled"). Its Kotlin side: modules/timer-signal.

/** The rest that runs, as the native code is told of it. */
export type FollowedRest = {
  /** When it is over, in ms of the phone's clock. */
  readonly endsAt: number;
  /** Whether its end is signalled: at `endsAt`, or at once when that has passed. */
  readonly isSignalled: boolean;
  readonly withSound: boolean;
  /** The line while it runs, beside the time, and once it is over. */
  readonly runningText: string;
  readonly overText: string;
  /** What the settings of the phone call these notifications. */
  readonly channelName: string;
  /** What a tap on the line opens. */
  readonly url: string;
};

/** What failed, in a constant text of the native code, and why: its exception, whose text stays on the phone. */
export type SignalFailure = { readonly operation: string; readonly cause: string };

export type TimerSignal = {
  /** Shows the line of the rest and waits for its end, in the place of what was told before. */
  readonly follow: (rest: FollowedRest) => void;
  /** No rest runs: the line goes, and no signal comes. */
  readonly stop: () => void;
  /** The signal of a start, once (requirements 8 «Сигнал таймера»). */
  readonly playExample: (withSound: boolean) => void;
  /** Asks for the notifications when the app never has; true: they were allowed just now. */
  readonly askForNotificationsOnce: () => Promise<boolean>;
  /** What failed after a call had returned. */
  readonly addListener: (
    event: 'onFailure',
    listener: (failure: SignalFailure) => void,
  ) => { readonly remove: () => void };
};

/** The sound stands in the place of the vibration. */
export const isBySound = (signal: UserSettings['timerSignal'] | undefined): boolean =>
  signal === TIMER_SIGNAL.Sound;
