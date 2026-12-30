import { type CurrentTimer, isRestTimer, isSetTimer, SIGNAL } from '@setvik/shared/model';
import { isRestOver, type TimedSignal } from '@setvik/shared/workout';

/** The timer the phone was told of last, the signals it was told, and when that was. */
export type ToldTimer = {
  readonly timer: CurrentTimer;
  readonly signals: readonly TimedSignal[];
  readonly at: number;
};

/** The newest one that has come by `now`; `after`: since then. */
const lastCome = (
  signals: readonly TimedSignal[],
  now: number,
  after = -Infinity,
): TimedSignal | undefined => signals.filter(({ at }) => at > after && at <= now).at(-1);

/** Whether «−15 с» has just brought the end of an ordinary rest: that is signalled at once (requirements 5.3). */
const isEndBrought = (timer: CurrentTimer, before: CurrentTimer, now: number): boolean =>
  isRestTimer(timer) &&
  isRestTimer(before) &&
  before.setId === timer.setId &&
  isRestOver(timer, now) &&
  !isRestOver(before, now);

/**
 * What the phone is to play of the timer that runs at `now`, in ms: all that is to come, and what came since it
 * was `told` last or just as this is told, for it may not have played that yet; it repeats none. Told nothing
 * before, as after a start of the app or an «Отменить», it plays nothing that has passed: late is silent.
 */
export const signalsToTell = (
  timer: CurrentTimer,
  signals: readonly TimedSignal[],
  { told, now }: { readonly told: ToldTimer | null; readonly now: number },
): readonly TimedSignal[] => {
  const toCome = signals.filter(({ at }) => at > now);
  if (told === null) return toCome;
  if (isEndBrought(timer, told.timer, now)) return [{ at: now, signal: SIGNAL.End }, ...toCome];
  const come = [lastCome(told.signals, now), lastCome(signals, now, told.at)]
    .flatMap((signal) => signal ?? [])
    .reduce<TimedSignal | null>(
      (last, signal) => (last === null || signal.at >= last.at ? signal : last),
      null,
    );
  return come === null ? toCome : [come, ...toCome];
};

/** The end of a set after which no timer runs: it is still signalled. Null: a gesture ended the timer. */
export const endToTell = (told: ToldTimer | null, now: number): TimedSignal | null => {
  if (told === null || !isSetTimer(told.timer)) return null;
  const last = lastCome(told.signals, now);
  return last?.signal === SIGNAL.End ? last : null;
};
