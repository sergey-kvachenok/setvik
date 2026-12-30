import { TIMER_SIGNAL, type UserSettings } from '@setvik/shared/model';
import type { TimedSignal } from '@setvik/shared/workout';

// The signals of the timers and their line, which the native code of this app plays and holds
// (decisions/workout-screen.md, "How the signals of a timer are played"). Its Kotlin side: modules/timer-signal.
// Times are in ms of the phone's clock.

/** What the line says from `from` on, until the next one. */
export type FollowedLine = {
  readonly from: number;
  /** Null: no timer runs, and there is no line. */
  readonly text: string | null;
  /** What the time beside it counts down to, or up from; null: it has none. */
  readonly zeroAt: number | null;
};

/** The timer that runs, as the native code is told of it: all that comes by itself, to its end. */
export type FollowedTimer = {
  readonly signals: readonly TimedSignal[];
  readonly lines: readonly FollowedLine[];
  readonly withSound: boolean;
  /** What the settings of the phone call these notifications. */
  readonly channelName: string;
  /** What a tap on the line opens. */
  readonly url: string;
};

/** What failed, in a constant text of the native code, and why: its exception, whose text stays on the phone. */
export type SignalFailure = { readonly operation: string; readonly cause: string };

export type TimerSignal = {
  /**
   * Plays the signals and shows the lines, in the place of those told before. A signal that has come already
   * is not repeated, and one that sounds is not cut.
   */
  readonly follow: (timer: FollowedTimer) => void;
  /** No timer runs: the line goes, and no signal comes. */
  readonly stop: () => void;
  /**
   * Whether the long signal or the one of an end that was told for `at` came; null: it may still come. Of an
   * `at` that has passed.
   */
  readonly hasSounded: (at: number) => boolean | null;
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
