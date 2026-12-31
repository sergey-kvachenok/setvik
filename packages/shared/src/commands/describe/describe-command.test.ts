import { describe, expect, it } from 'vitest';

import { PROGRAM_STATUS } from '../../model/program';
import { LOCALES } from '../../model/constants';
import { TABLE_NAME } from '../../model/row-change-tables';
import { formatMessage } from '../../i18n/format';
import {
  createMemoryModel,
  makeCommand,
  makeExercise,
  makeProgram,
  makeProgramExercise,
  makeProgramWorkout,
  makeSettings,
  TEST_ID,
  testUuid,
} from '../../testing';
import { COMMAND_KIND } from '../vocabulary';
import { describeCommand } from './describe-command';

const model = createMemoryModel({ [TABLE_NAME.UserSettings]: [makeSettings()] });

describe('describeCommand', () => {
  it.each([
    [
      makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled: false }),
      ['Настройки сохранены', 'Settings saved', 'Ustawienia zapisane'],
    ],
    [
      makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: TEST_ID.WorkoutSet }),
      ['Подход удалён', 'Set deleted', 'Usunięto serię'],
    ],
  ])('describes $kind in three languages', (command, texts) => {
    const description = describeCommand(command, model);
    if (description?.ok !== true) throw new Error('no description');
    expect(LOCALES.map((locale) => formatMessage(locale, description.message))).toEqual(texts);
  });

  it('says of an archived exercise what programs it stays in, in their order and each once', () => {
    // One of the archive holds it too: a delete of the exercise would take it out of there.
    const full = {
      id: testUuid(100),
      name: 'Фулбади',
      position: 1,
      status: PROGRAM_STATUS.Archived,
    };
    const inFull = { id: testUuid(112), programId: full.id, name: 'Фулбади А' };
    const place = (n: number, programWorkoutId: string, position = 0) =>
      makeProgramExercise({ id: testUuid(n), programWorkoutId, position });
    const said = (...places: readonly ReturnType<typeof place>[]) => {
      const description = describeCommand(
        makeCommand(COMMAND_KIND.ArchiveExercise, {
          id: testUuid(300),
          exerciseSlug: null,
          exerciseId: TEST_ID.Exercise,
          editsId: testUuid(301),
        }),
        createMemoryModel({
          [TABLE_NAME.UserSettings]: [makeSettings()],
          [TABLE_NAME.Exercises]: [makeExercise({ name: 'Жим' })],
          [TABLE_NAME.Programs]: [makeProgram(full), makeProgram()],
          [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout(inFull), makeProgramWorkout()],
          [TABLE_NAME.ProgramExercises]: places,
        }),
      );
      return description?.ok === true && formatMessage('ru', description.message);
    };
    const split = TEST_ID.ProgramWorkout;
    expect(said()).toBe('В архиве: Жим');
    expect(said(place(200, split), place(201, split, 1))).toBe(
      'В архиве: Жим · осталось в программе «Мой сплит»',
    );
    expect(said(place(200, inFull.id), place(201, split))).toBe(
      'В архиве: Жим · осталось в программах «Мой сплит», «Фулбади»',
    );
  });
});
