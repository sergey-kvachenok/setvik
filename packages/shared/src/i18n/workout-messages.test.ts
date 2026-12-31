import { LOCALES } from '../model/constants';
import { mainMeasureNameOf } from '../exercise/main-measure';
import { describe, expect, it } from 'vitest';

import { MESSAGES } from './catalog';
import { formatParam } from './format';
import {
  begunMessage,
  bestTimeMessage,
  exerciseHistoryMessage,
  finishDoneMessage,
  finishLeftMessage,
  isPausedMessage,
  stillOnMessage,
  lastTimeMessage,
  leavesWorkoutMessage,
  lockedBySetMessage,
  lockedMessage,
  numbersFromMessage,
  numbersOfDayMessage,
  pausedSinceMessage,
  removedMessage,
  restRunsMessage,
  roundsLeftMessage,
  setLockedMessage,
  setOfCountMessage,
  setSavedMessage,
  setsDoneMessage,
  setsSaidMessage,
  setTitleMessage,
  setTooShortMessage,
  supersetHintMessage,
  supersetLetter,
} from './workout-messages';

describe('how many sets are done', () => {
  it.each([
    ['ru', 1, 5, 'сделан 1 из 5 подходов'],
    ['ru', 2, 5, 'сделано 2 из 5 подходов'],
    ['ru', 0, 1, 'сделано 0 из 1 подхода'],
    ['ru', 5, 21, 'сделано 5 из 21 подхода'],
    ['ru', 21, 22, 'сделан 21 из 22 подходов'],
    ['en', 1, 5, '1 of 5 sets done'],
    ['en', 0, 1, '0 of 1 set done'],
    ['pl', 1, 5, 'zrobiona 1 z 5 serii'],
    ['pl', 3, 5, 'zrobione 3 z 5 serii'],
    ['pl', 5, 5, 'zrobionych 5 z 5 serii'],
  ] as const)('%s: %i of %i', (locale, done, count, said) => {
    expect(formatParam(locale, setsDoneMessage({ done, count }))).toBe(said);
  });

  it('the reminder names the exercise', () => {
    expect(formatParam('ru', begunMessage('Становая тяга', { done: 1, count: 3 }))).toBe(
      'Становая тяга · сделан 1 из 3 подходов.',
    );
  });
});

describe('why an exercise waits for the rest of another one, or for that after a round of a superset', () => {
  it.each([
    ['ru', 'Приседания со штангой', 'Отдых · Приседания со штангой.', 'Отдых после круга.'],
    ['en', 'Squat', 'Rest · Squat.', 'Rest after the round.'],
    ['pl', 'Przysiad', 'Przerwa · Przysiad.', 'Przerwa po rundzie.'],
  ] as const)('%s: instead of «Готово»', (locale, name, ofOne, afterRound) => {
    const said = [false, true].map((is) => formatParam(locale, lockedMessage(name, is)));
    expect(said).toEqual([ofOne, afterRound]);
  });

  it.each([
    ['ru', 'Идёт отдых · Планка', 'Идёт отдых после круга'],
    ['en', 'Rest running · Планка', 'Rest after the round is running'],
    ['pl', 'Trwa przerwa · Планка', 'Trwa przerwa po rundzie'],
  ] as const)('%s: in «⋯»', (locale, ofOne, afterRound) => {
    const said = [false, true].map((is) => formatParam(locale, restRunsMessage('Планка', is)));
    expect(said).toEqual([ofOne, afterRound]);
  });
});

it.each([
  [
    'ru',
    'Идёт подход · Планка. Чтобы делать это упражнение, остановите подход.',
    'Идёт подход 1. Чтобы делать другой, остановите его.',
    'Подход 2 из 3',
    'Меньше 5 секунд — подход не записан',
  ],
  [
    'en',
    'Set running · Планка. To do this exercise, stop that set.',
    'Set 1 is running. To do another one, stop it.',
    'Set 2 of 3',
    'Less than 5 seconds — the set was not recorded',
  ],
  [
    'pl',
    'Trwa seria · Планка. Aby robić to ćwiczenie, zatrzymaj serię.',
    'Trwa seria 1. Aby robić inną, zatrzymaj ją.',
    'Seria 2 z 3',
    'Mniej niż 5 sekund — seria nie została zapisana',
  ],
] as const)('%s: what is said of a set that runs', (locale, other, another, running, short) => {
  const said = [
    lockedBySetMessage('Планка'),
    setLockedMessage(1),
    setOfCountMessage({ isWarmUp: false, number: 2, count: 3 }),
    setTooShortMessage(),
  ].map((message) => formatParam(locale, message));
  expect(said).toEqual([other, another, running, short]);
});

it('a warm-up is called so, and never a set', () => {
  const warmUp = { isWarmUp: true, number: 1, count: 2 };
  const messages = [
    setTitleMessage(warmUp),
    setTitleMessage(warmUp, true),
    setOfCountMessage(warmUp),
    setSavedMessage(warmUp),
  ];
  expect(LOCALES.map((locale) => messages.map((said) => formatParam(locale, said)))).toEqual([
    ['Разминка 1', 'Разминка 1, сделана', 'Разминка 1 из 2', 'Разминка 1 сохранена'],
    ['Warm-up 1', 'Warm-up 1, done', 'Warm-up 1 of 2', 'Warm-up 1 saved'],
    ['Rozgrzewka 1', 'Rozgrzewka 1, zrobiona', 'Rozgrzewka 1 z 2', 'Zapisano rozgrzewkę 1'],
  ]);
});

describe('the history of an exercise', () => {
  it.each([
    ['ru', 1, 'История и прогресс · 1 тренировка'],
    ['ru', 3, 'История и прогресс · 3 тренировки'],
    ['ru', 11, 'История и прогресс · 11 тренировок'],
    ['ru', 0, 'История и прогресс'],
    ['ru', null, 'История и прогресс'],
    ['en', 1, 'History and progress · 1 workout'],
    ['en', 3, 'History and progress · 3 workouts'],
    ['pl', 1, 'Historia i postępy · 1 trening'],
    ['pl', 3, 'Historia i postępy · 3 treningi'],
    ['pl', 11, 'Historia i postępy · 11 treningów'],
  ] as const)('%s: %s workouts', (locale, workouts, said) => {
    expect(formatParam(locale, exerciseHistoryMessage(workouts))).toBe(said);
  });
});

describe('the last time of an exercise', () => {
  it.each([
    ['ru', '2026-12-01', '2026-12-26', 'Прошлый раз, 1 дек: 100×5'],
    ['ru', '2025-11-05', '2026-01-02', 'Прошлый раз, 5 ноя 2025: 100×5'],
    ['ru', '2026-05-31', '2026-06-01', 'Прошлый раз, 31 мая: 100×5'],
    ['en', '2026-12-01', '2026-12-26', 'Last time, Dec 1: 100×5'],
    ['en', '2025-11-05', '2026-01-02', 'Last time, Nov 5, 2025: 100×5'],
    ['pl', '2026-10-09', '2026-12-26', 'Ostatnio, 9 paź: 100×5'],
    ['pl', '2025-11-05', '2026-01-02', 'Ostatnio, 5 lis 2025: 100×5'],
  ] as const)('%s: %s, today %s', (locale, day, today, said) => {
    expect(formatParam(locale, lastTimeMessage(day, today, '100×5'))).toBe(said);
  });
});

describe('what is said of a workout that is finished', () => {
  it.each([
    ['ru', 4, 17, 'Сделано 4 из 17 подходов', '13 не сделаны'],
    ['ru', 1, 2, 'Сделано 1 из 2 подходов', '1 не сделан'],
    ['ru', 1, 22, 'Сделано 1 из 22 подходов', '21 не сделан'],
    ['ru', 19, 21, 'Сделано 19 из 21 подхода', '2 не сделаны'],
    ['ru', 1, 1, 'Сделано 1 из 1 подхода', null],
    ['en', 4, 17, '4 of 17 sets done', '13 not done'],
    ['en', 1, 1, '1 of 1 set done', null],
    ['pl', 4, 17, 'Zrobiono 4 z 17 serii', '13 niezrobionych'],
    ['pl', 3, 5, 'Zrobiono 3 z 5 serii', '2 niezrobione'],
    ['pl', 4, 5, 'Zrobiono 4 z 5 serii', '1 niezrobiona'],
    ['pl', 5, 5, 'Zrobiono 5 z 5 serii', null],
  ] as const)('%s: %i of %i', (locale, done, count, said, leftSaid) => {
    expect(formatParam(locale, finishDoneMessage({ done, count }))).toBe(said);
    const left = finishLeftMessage({ done, count });
    expect(left && formatParam(locale, left)).toBe(leftSaid);
  });
});

describe('what a deleted exercise takes from the running workout', () => {
  it.each([
    ['ru', 0, 'Уйдёт из идущей тренировки'],
    ['ru', 1, 'Уйдёт из идущей тренировки вместе с 1 сделанным подходом'],
    ['ru', 2, 'Уйдёт из идущей тренировки вместе с 2 сделанными подходами'],
    ['ru', 5, 'Уйдёт из идущей тренировки вместе с 5 сделанными подходами'],
    ['ru', 11, 'Уйдёт из идущей тренировки вместе с 11 сделанными подходами'],
    ['ru', 21, 'Уйдёт из идущей тренировки вместе с 21 сделанным подходом'],
    ['en', 0, 'It leaves the workout in progress'],
    ['en', 1, 'It leaves the workout in progress together with 1 done set'],
    ['en', 2, 'It leaves the workout in progress together with 2 done sets'],
    ['pl', 0, 'Zniknie z trwającego treningu'],
    ['pl', 1, 'Zniknie z trwającego treningu razem z 1 zrobioną serią'],
    ['pl', 2, 'Zniknie z trwającego treningu razem z 2 zrobionymi seriami'],
    ['pl', 5, 'Zniknie z trwającego treningu razem z 5 zrobionymi seriami'],
  ] as const)('%s: %i done', (locale, done, said) => {
    expect(formatParam(locale, leavesWorkoutMessage(done))).toBe(said);
  });
});

describe('what is said of an exercise taken out of the workout', () => {
  it.each([
    ['ru', 1, 'Убрано: Планка · 1 сделанный подход сохранится в истории'],
    ['ru', 2, 'Убрано: Планка · 2 сделанных подхода сохранятся в истории'],
    ['ru', 5, 'Убрано: Планка · 5 сделанных подходов сохранятся в истории'],
    ['en', 1, 'Removed: Планка · 1 done set stays in the history'],
    ['en', 2, 'Removed: Планка · 2 done sets stay in the history'],
    ['pl', 1, 'Usunięto: Планка · 1 zrobiona seria zostanie w historii'],
    ['pl', 2, 'Usunięto: Планка · 2 zrobione serie zostaną w historii'],
    ['pl', 5, 'Usunięto: Планка · 5 zrobionych serii zostanie w historii'],
  ] as const)('%s: %i done', (locale, done, said) => {
    expect(formatParam(locale, removedMessage('Планка', done, true))).toBe(said);
  });

  it('of nothing done, and of only a warm-up', () => {
    const texts = (isWarmUpDone: boolean) =>
      LOCALES.map((locale) => formatParam(locale, removedMessage('Жим', 0, isWarmUpDone)));
    expect(texts(false)).toEqual(['Убрано: Жим', 'Removed: Жим', 'Usunięto: Жим']);
    expect(texts(true)).toEqual([
      'Убрано: Жим · разминка сохранится в истории',
      'Removed: Жим · the warm-up stays in the history',
      'Usunięto: Жим · rozgrzewka zostanie w historii',
    ]);
  });
});

it('a time the numbers may be taken from has its day, once there was one', () => {
  expect(formatParam('ru', numbersOfDayMessage('last', '2026-12-01', '2026-12-27'))).toBe(
    'Как в прошлый раз, 1 дек',
  );
  expect(formatParam('ru', numbersFromMessage('best'))).toBe('Как в лучший раз');
  expect(formatParam('ru', numbersFromMessage(null))).toBe('Как в программе');
});

it.each([
  ['weight_reps', 'расчётный максимум'],
  ['bodyweight', 'повторов в подходе'],
  ['time', 'самый долгий подход'],
  ['cardio', 'дистанция'],
] as const)('the best time of %s is by its main measure', (type, measure) => {
  expect(formatParam('ru', bestTimeMessage(mainMeasureNameOf(type)))).toBe(
    `Лучший раз — тренировка с лучшим подходом (${measure}).`,
  );
});

describe('a superset', () => {
  it.each([
    ['ru', 1, 'остался 1 круг'],
    ['ru', 3, 'осталось 3 круга'],
    ['ru', 5, 'осталось 5 кругов'],
    ['en', 1, '1 round left'],
    ['en', 3, '3 rounds left'],
    ['pl', 1, 'została 1 runda'],
    ['pl', 3, 'zostały 3 rundy'],
    ['pl', 5, 'zostało 5 rund'],
  ] as const)('%s: how many rounds are left of it, %i', (locale, rounds, said) => {
    const message = roundsLeftMessage(rounds);
    expect(message && formatParam(locale, message)).toBe(said);
  });

  it('says none once every set is done', () => {
    expect(roundsLeftMessage(0)).toBeNull();
  });

  it('marks its exercises with the letters of the language, and past the last one with numbers', () => {
    const marks = [0, 1, 2, 5].map((at) => supersetLetter(MESSAGES.ru['superset.letters'], at));
    expect(marks).toEqual(['А', 'Б', 'В', 'Е']);
    expect(supersetLetter(MESSAGES.en['superset.letters'], 1)).toBe('B');
    expect(supersetLetter('АБ', 2)).toBe('3');
  });

  it('is explained by the turns of its first two', () => {
    expect(formatParam('ru', supersetHintMessage(MESSAGES.ru['superset.letters']))).toBe(
      'Подходы пойдут по очереди: А1, Б1, А2, Б2…; отдых — после круга. Можно и перетащить упражнение на другое.',
    );
  });
});

describe('since when a workout is paused', () => {
  it.each([
    ['ru', '2026-12-27', 'с 19:42'],
    ['ru', '2026-12-28', 'со вчера, 19:42'],
    ['ru', '2026-12-29', 'с 27 дек, 19:42'],
    ['ru', '2027-01-02', 'с 27 дек 2026, 19:42'],
    ['en', '2026-12-27', 'since 19:42'],
    ['en', '2026-12-28', 'since yesterday, 19:42'],
    ['en', '2026-12-29', 'since Dec 27, 19:42'],
    ['en', '2027-01-02', 'since Dec 27, 2026, 19:42'],
    ['pl', '2026-12-27', 'od 19:42'],
    ['pl', '2026-12-28', 'od wczoraj, 19:42'],
    ['pl', '2026-12-29', 'od 27 gru, 19:42'],
    ['pl', '2027-01-02', 'od 27 gru 2026, 19:42'],
  ] as const)('%s, seen on %s: %s', (locale, today, text) => {
    const since = pausedSinceMessage({ time: '19:42', day: '2026-12-27', today });
    expect(formatParam(locale, since)).toBe(text);
  });

  it('is yesterday on the first of January too', () => {
    const since = pausedSinceMessage({ time: '23:50', day: '2026-12-31', today: '2027-01-01' });
    expect(formatParam('ru', since)).toBe('со вчера, 23:50');
  });
});

describe('the question of a forgotten workout', () => {
  const said = (locale: 'ru' | 'en' | 'pl', kind: 'done' | 'runs') =>
    formatParam(
      locale,
      setsSaidMessage({ kind, at: '2026-01-05T19:42:00.000Z' }, (at) => at.slice(11, 16)),
    );

  it.each([
    ['ru', 'Последний подход — 19:42'],
    ['en', 'Last set at 19:42'],
    ['pl', 'Ostatnia seria — 19:42'],
  ] as const)('%s, after a done set', (locale, text) => {
    expect(said(locale, 'done')).toBe(text);
  });

  it.each([
    ['ru', 'Подход идёт с 19:42'],
    ['en', 'A set has been running since 19:42'],
    ['pl', 'Seria trwa od 19:42'],
  ] as const)('%s, while a set runs', (locale, text) => {
    expect(said(locale, 'runs')).toBe(text);
  });

  it.each([
    ['ru', 'Подходов пока нет', 'Тренировка на паузе с 19:42'],
    ['en', 'No sets yet', 'Workout paused since 19:42'],
    ['pl', 'Nie ma jeszcze żadnej serii', 'Trening wstrzymany od 19:42'],
  ] as const)('%s, without a set, and the pause in its stead', (locale, asked, paused) => {
    expect(
      formatParam(
        locale,
        setsSaidMessage({ kind: 'none' }, () => ''),
      ),
    ).toBe(asked);
    expect(formatParam(locale, isPausedMessage(null, '19:42'))).toBe(paused);
  });

  it.each([
    ['ru', 'Тренировка «Ноги А» ещё идёт?', 'Тренировка «Ноги А» на паузе с 19:42'],
    ['en', 'Is the workout “Ноги А” still on?', 'Workout “Ноги А” paused since 19:42'],
    ['pl', 'Trening „Ноги А” jeszcze trwa?', 'Trening „Ноги А” wstrzymany od 19:42'],
  ] as const)('%s, of a workout started from a program', (locale, asked, paused) => {
    expect(formatParam(locale, stillOnMessage('Ноги А'))).toBe(asked);
    expect(formatParam(locale, isPausedMessage('Ноги А', '19:42'))).toBe(paused);
  });
});
