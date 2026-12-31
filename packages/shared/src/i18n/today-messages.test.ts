import { expect, it } from 'vitest';

import { formatMessage } from './format';
import {
  backToPlannedMessage,
  inRoundMessage,
  plannedDayMessage,
  startsFromLastMessage,
  todayProgramMessage,
} from './today-messages';

it.each([
  ['ru', false, 'Программа «Мой сплит» · по плану'],
  ['ru', true, 'Программа «Мой сплит» · выбрана на сегодня'],
  ['en', false, 'Program “Мой сплит” · as planned'],
  ['pl', true, 'Program „Мой сплит” · wybrany na dziś'],
] as const)('%s: whose workout it is, chosen %s', (locale, isChosen, said) => {
  expect(formatMessage(locale, todayProgramMessage('Мой сплит', isChosen))).toBe(said);
});

it('says the day whose numbers a workout starts with, with its year when it is another', () => {
  const said = (day: string) => formatMessage('ru', startsFromLastMessage(day, '2026-12-27'));
  expect(said('2026-12-01')).toBe('Начнём со значений прошлого раза, 1 дек');
  expect(said('2025-11-05')).toBe('Начнём со значений прошлого раза, 5 ноя 2025');
});

it('names the planned workout beside another one', () => {
  expect(formatMessage('ru', plannedDayMessage('Ноги А'))).toBe('По плану «Ноги А»');
  expect(formatMessage('ru', backToPlannedMessage('Ноги А'))).toBe('Вернуть «Ноги А»');
});

it.each([
  ['done', 'Ноги А, сделана в этом круге'],
  ['passed_over', 'Ноги А, пропущена в этом круге'],
  ['next', 'Ноги А, следующая'],
  ['ahead', 'Ноги А, впереди'],
] as const)('says in words what the colour of a workout is: %s', (place, said) => {
  expect(formatMessage('ru', inRoundMessage('Ноги А', place))).toBe(said);
});
