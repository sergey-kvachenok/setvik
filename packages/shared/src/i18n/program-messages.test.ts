import { describe, expect, it } from 'vitest';

import { formatMessage } from './format';
import {
  exerciseArchivedMessage,
  leavesProgramsMessage,
  plannedSetsMessage,
  programCircleMessage,
  programDeleteMessage,
  programNumberMessage,
  programPlanMessage,
  programRowMessage,
  programWorkoutMessage,
  programWorkoutNumberMessage,
  timesAWeekMessage,
} from './program-messages';

describe('the messages of the programs', () => {
  it('the sets alone are said in short', () => {
    expect(formatMessage('ru', plannedSetsMessage(['100×5', '100×5']))).toBe('2 × 100×5');
    expect(formatMessage('pl', plannedSetsMessage(['1', '2']))).toBe('2 serie');
  });

  it.each([
    ['ru', 4, 0, '4 тренировки по кругу'],
    ['ru', 4, 1, '4 тренировки по кругу · ещё 1 программа'],
    ['ru', 1, 2, '1 тренировка по кругу · ещё 2 программы'],
    ['ru', 11, 5, '11 тренировок по кругу · ещё 5 программ'],
    ['en', 1, 1, '1 workout in rotation · 1 more program'],
    ['en', 4, 2, '4 workouts in rotation · 2 more programs'],
    ['pl', 4, 1, '4 treningi w cyklu · jeszcze 1 program'],
    ['pl', 5, 5, '5 treningów w cyklu · jeszcze 5 programów'],
  ] as const)('%s: %i workouts, %i other programs', (locale, workouts, others, said) => {
    expect(formatMessage(locale, programCircleMessage(workouts, others))).toBe(said);
  });

  it('a row of the list says of the active one that it is', () => {
    expect(formatMessage('ru', programRowMessage(4, true))).toBe('4 тренировки · активная');
    expect(formatMessage('ru', programRowMessage(3, false))).toBe('3 тренировки');
  });

  it.each([
    ['ru', 1, '1 тренировка программы удалится'],
    ['ru', 4, '4 тренировки программы удалятся'],
    ['ru', 21, '21 тренировка программы удалится'],
    ['en', 1, '1 workout of the program will be deleted'],
    ['pl', 1, '1 trening programu zostanie usunięty'],
    ['pl', 3, '3 treningi programu zostaną usunięte'],
    ['pl', 5, '5 treningów programu zostanie usuniętych'],
  ] as const)('%s: what a delete takes with it, %i', (locale, workouts, said) => {
    expect(formatMessage(locale, programDeleteMessage(workouts))).toBe(said);
  });

  it.each([
    ['ru', 3, 3, '3 раза в неделю'],
    ['ru', 2, 3, '2–3 раза в неделю'],
    ['ru', 3, 6, '3–6 раз в неделю'],
    ['ru', 5, 5, '5 раз в неделю'],
    ['ru', 1, 1, '1 раз в неделю'],
    ['en', 2, 3, '2–3 times a week'],
    ['pl', 5, 5, '5 razy w tygodniu'],
  ] as const)('%s: a program for %i to %i times a week', (locale, min, max, said) => {
    expect(formatMessage(locale, timesAWeekMessage({ min, max }))).toBe(said);
  });

  it('a new program and a new workout are named in the language of the app', () => {
    expect(formatMessage('ru', programNumberMessage(3))).toBe('Программа 3');
    expect(formatMessage('pl', programWorkoutNumberMessage(5))).toBe('Trening 5');
  });

  it.each([
    ['ru', ['100×5', '100×5'], '2 × 100×5 · отдых 2:00'],
    ['ru', ['100×5'], '1 × 100×5 · отдых 2:00'],
    ['ru', ['100×5', '90×8'], '2 подхода · отдых 2:00'],
    ['ru', ['1', '2', '3', '4', '5'], '5 подходов · отдых 2:00'],
    ['en', ['1', '2'], '2 sets · rest 2:00'],
    ['pl', ['1', '2'], '2 serie · przerwa 2:00'],
    ['pl', ['1', '2', '3', '4', '5'], '5 serii · przerwa 2:00'],
  ] as const)('%s: what is planned of an exercise with the sets %j', (locale, sets, said) => {
    expect(formatMessage(locale, programPlanMessage(sets, '2:00'))).toBe(said);
  });

  it.each([
    ['ru', [], 'Пусто'],
    ['ru', ['Присед'], '1 упражнение: Присед'],
    ['ru', ['Присед', 'Планка'], '2 упражнения: Присед · Планка'],
    ['en', ['Squat', 'Plank'], '2 exercises: Squat · Plank'],
    ['pl', ['a', 'b', 'c', 'd', 'e'], '5 ćwiczeń: a · b · c · d · e'],
  ] as const)('%s: what is in a workout of %j', (locale, names, said) => {
    expect(formatMessage(locale, programWorkoutMessage(names))).toBe(said);
  });

  const SPLIT = { name: 'Мой сплит', workouts: ['Ноги А', 'Ноги Б'] };
  const FULL = { name: 'Фулбади', workouts: ['Фулбади А'] };

  it.each([
    ['ru', [SPLIT], 'Уйдёт из программы «Мой сплит» (Ноги А, Ноги Б)'],
    ['ru', [SPLIT, FULL], 'Уйдёт из программ: «Мой сплит» (Ноги А, Ноги Б), «Фулбади» (Фулбади А)'],
    ['en', [FULL], 'It leaves the program “Фулбади” (Фулбади А)'],
    ['pl', [FULL], 'Zniknie z programu „Фулбади” (Фулбади А)'],
  ] as const)('%s: what programs a deleted exercise leaves', (locale, programs, said) => {
    const message = leavesProgramsMessage(programs);
    expect(message && formatMessage(locale, message)).toBe(said);
    expect(leavesProgramsMessage([])).toBeNull();
  });

  it.each([
    ['ru', [], 'В архиве: Жим'],
    ['ru', [SPLIT], 'В архиве: Жим · осталось в программе «Мой сплит»'],
    ['ru', [SPLIT, FULL], 'В архиве: Жим · осталось в программах «Мой сплит», «Фулбади»'],
    ['en', [SPLIT, FULL], 'Archived: Жим · still in the programs “Мой сплит”, “Фулбади”'],
    ['pl', [SPLIT], 'W archiwum: Жим · zostaje w programie „Мой сплит”'],
  ] as const)('%s: what programs an archived exercise stays in, %j', (locale, programs, said) => {
    expect(formatMessage(locale, exerciseArchivedMessage('Жим', programs))).toBe(said);
  });
});
