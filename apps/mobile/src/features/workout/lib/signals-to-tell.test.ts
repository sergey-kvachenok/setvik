import { makeRestTimer, makeSetTimer, testIsoAt, testUuid } from '@setvik/shared/testing';
import type { TimedSignal } from '@setvik/shared/workout';
import { describe, expect, it } from 'vitest';

import { endToTell, signalsToTell, type ToldTimer } from './signals-to-tell';

// The moment two things meet at: the app writes what came at a 0 while the phone plays its signal. The times are
// seconds since TEST_NOW.

const [FIRST, SECOND] = [testUuid(300), testUuid(301)];
const at = (seconds: number): number => Date.parse(testIsoAt(seconds));
/** «end 25 start 40»: the signals, by their moments. */
const list = (text: string): TimedSignal[] =>
  (text.match(/\w+ [\d.]+/g) ?? []).map((one) => {
    const [signal, seconds] = one.split(' ') as [TimedSignal['signal'], string];
    return { at: at(Number(seconds)), signal };
  });

const CHAIN = 'short 2 short 3 short 4 start 5 end 25 short 37 short 38 short 39 start 40 end 60';
const REST = 'short 37 short 38 short 39 start 40 end 60';
const set = makeSetTimer({ setId: FIRST, setStartsAt: testIsoAt(5) });
const rest = (endsAt: number, goesOn = true) =>
  makeRestTimer({ setId: FIRST, restEndsAt: testIsoAt(endsAt), goesOn });
const toldOf = (timer: ToldTimer['timer'], signals: string, seconds: number): ToldTimer => ({
  timer,
  signals: list(signals),
  at: at(seconds),
});

describe('what the phone is told to play', () => {
  it('is all that is to come', () => {
    expect(signalsToTell(set, list(CHAIN), { told: null, now: at(0) })).toEqual(list(CHAIN));
  });

  it('has the end that comes just as the app writes it, once', () => {
    const told = toldOf(set, CHAIN, 0);
    expect(signalsToTell(rest(40), list(REST), { told, now: at(25.004) })).toEqual(
      list(`end 25 ${REST}`),
    );
  });

  it('has the start of the next set, which came with the end of the rest', () => {
    const told = toldOf(rest(40), REST, 25);
    const next = makeSetTimer({ setId: SECOND, setStartsAt: testIsoAt(40) });
    const signals = list('short 37 short 38 short 39 start 40 end 60');
    expect(signalsToTell(next, signals, { told, now: at(40.002) })).toEqual(
      list('start 40 end 60'),
    );
  });

  it('has the start that «Начать подход» brings, and none of the short ones before it', () => {
    const told = toldOf(rest(40), REST, 25);
    const next = makeSetTimer({ setId: SECOND, setStartsAt: testIsoAt(30) });
    const signals = list('short 27 short 28 short 29 start 30 end 50');
    expect(signalsToTell(next, signals, { told, now: at(30.01) })).toEqual(list('start 30 end 50'));
  });

  it('has the end that «−15 с» brings, at once and not in the past', () => {
    const told = toldOf(rest(40, false), 'end 40', 25);
    expect(signalsToTell(rest(25, false), list('end 25'), { told, now: at(33) })).toEqual(
      list('end 33'),
    );
  });

  it('has nothing that passed before the phone was told of a timer: late is silent', () => {
    expect(signalsToTell(rest(40), list(REST), { told: null, now: at(41) })).toEqual(
      list('end 60'),
    );
    expect(signalsToTell(rest(40, false), list('end 40'), { told: null, now: at(40.5) })).toEqual(
      [],
    );
  });
});

describe('without a timer', () => {
  it('the end of the last set still comes', () => {
    expect(endToTell(toldOf(set, 'start 5 end 25', 0), at(25.003))).toEqual(list('end 25')[0]);
  });

  it.each([
    ['after «Стоп» before it', toldOf(set, 'start 5 end 25', 0), 20],
    ['after «Начать подход»', toldOf(rest(40, false), 'end 40', 25), 40.002],
    ['when none was told', null, 30],
  ])('nothing comes %s', (_name, told, now) => {
    expect(endToTell(told, at(now))).toBeNull();
  });
});
