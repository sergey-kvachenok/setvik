import { type ProgramWorkout, TABLE_NAME } from '@tally/shared/model';
import { makeProgram, makeProgramWorkout, type MemorySeed, testUuid } from '@tally/shared/testing';

import {
  PREVIEW_PROGRAM,
  PREVIEW_PROGRAM_WORKOUT,
  PREVIEW_PROGRAMS,
  type PreviewPrograms,
} from './preview-query';

/** The names of the two programs and of the workouts of each; the second workout of the first one is the next. */
type Named = {
  readonly active: string;
  readonly other: string;
  readonly ofActive: readonly string[];
  readonly ofOther: readonly string[];
};

const USUAL: Named = {
  active: 'Мой сплит',
  other: 'Фулбади',
  ofActive: ['Ноги А', 'Верх А', 'Ноги Б', 'Верх Б'],
  ofOther: ['Фулбади А', 'Фулбади Б'],
};
/** As long as a name may be (PROGRAM_NAME_MAX_LENGTH), of words and of one word. */
const WORDS = 'Верх и низ на лето: четыре дня в неделю!';
const ONE_WORD = 'Подтягивание'.repeat(4).slice(0, WORDS.length);
const LONGEST: Named = {
  active: WORDS,
  other: ONE_WORD,
  ofActive: [ONE_WORD, WORDS],
  ofOther: [WORDS],
};

const { First, Next, Third } = PREVIEW_PROGRAM_WORKOUT;
const IDS_OF_ACTIVE = [First, Next, Third, testUuid(0x134)];
const IDS_OF_OTHER = [testUuid(0x141), testUuid(0x142)];

const workoutsOf = (
  programId: string,
  ids: readonly string[],
  names: readonly string[],
  next: number,
): readonly ProgramWorkout[] =>
  names.map((name, position) =>
    makeProgramWorkout({
      id: ids[position] ?? '',
      programId,
      name,
      position,
      isNext: position === next,
    }),
  );

/** The rows of the programs a preview opens with. */
export const previewProgramSeed = (programs: PreviewPrograms): MemorySeed => {
  if (programs === PREVIEW_PROGRAMS.None) return {};
  const { active, other, ofActive, ofOther } =
    programs === PREVIEW_PROGRAMS.LongestNames ? LONGEST : USUAL;
  return {
    [TABLE_NAME.Programs]: [
      makeProgram({ id: PREVIEW_PROGRAM.Active, name: active }),
      makeProgram({ id: PREVIEW_PROGRAM.Other, name: other, position: 1, isActive: false }),
    ],
    [TABLE_NAME.ProgramWorkouts]: [
      ...workoutsOf(PREVIEW_PROGRAM.Active, IDS_OF_ACTIVE, ofActive, 1),
      ...workoutsOf(PREVIEW_PROGRAM.Other, IDS_OF_OTHER, ofOther, 0),
    ],
  };
};
