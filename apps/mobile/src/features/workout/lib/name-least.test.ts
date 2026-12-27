import { expect, it } from 'vitest';

import { nameLeast } from './name-least';

const ROOM = { least: 50, letter: 10 };

it.each([
  ['Жим лёжа', 50],
  ['Подтягивания обратным хватом', 120],
  ['Гоблет-присед', 60],
])('%s needs the room of its longest word: %i', (name, room) => {
  expect(nameLeast(name, ROOM)).toBe(room);
});
