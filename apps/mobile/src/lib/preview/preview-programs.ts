import { type ProgramExercise, TABLE_NAME } from '@tally/shared/model';
import {
  makeProgram,
  makeProgramExercise,
  makeProgramWorkouts,
  type MemorySeed,
  testUuid,
} from '@tally/shared/testing';

import {
  PREVIEW_CATALOG,
  PREVIEW_EXERCISE,
  PREVIEW_LONGEST_NAMED,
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

const { First, Next, Third, Empty } = PREVIEW_PROGRAM_WORKOUT;
const IDS_OF_ACTIVE = [First, Next, Third, Empty];
const IDS_OF_OTHER = [testUuid(0x141), testUuid(0x142)];

type Planned = Pick<ProgramExercise, 'exerciseSlug' | 'exerciseId'> & {
  readonly isWithPrevious?: boolean;
};
const catalog = (exerciseSlug: string): Planned => ({ exerciseSlug, exerciseId: null });
const own = (exerciseId: string): Planned => ({ exerciseSlug: null, exerciseId });
const inSuperset = (exercise: Planned): Planned => ({ ...exercise, isWithPrevious: true });

/** What is in each workout of the active program. */
const EXERCISES: readonly (readonly [string, readonly Planned[]])[] = [
  [
    First,
    [
      own(PREVIEW_EXERCISE.InOwnGroup),
      catalog(PREVIEW_CATALOG.Edited),
      inSuperset(own(PREVIEW_EXERCISE.InGroup)),
      catalog(PREVIEW_CATALOG.Archived),
      own(PREVIEW_EXERCISE.WithoutGroup),
    ],
  ],
  [Next, [catalog(PREVIEW_CATALOG.Squat), own(PREVIEW_EXERCISE.Cardio)]],
];
const LONGEST_EXERCISES: typeof EXERCISES = [
  [
    First,
    [
      own(PREVIEW_LONGEST_NAMED.Words),
      inSuperset(own(PREVIEW_LONGEST_NAMED.OneWord)),
      own(PREVIEW_LONGEST_NAMED.OneWord),
      catalog(PREVIEW_CATALOG.LongName),
    ],
  ],
];

const exerciseRows = (exercises: typeof EXERCISES): readonly ProgramExercise[] =>
  exercises.flatMap(([programWorkoutId, planned], at) =>
    planned.map((exercise, position) =>
      makeProgramExercise({
        ...exercise,
        id: testUuid(0x150 + at * 16 + position),
        programWorkoutId,
        position,
      }),
    ),
  );

/** The rows of the programs a preview opens with. */
export const previewProgramSeed = (programs: PreviewPrograms): MemorySeed => {
  if (programs === PREVIEW_PROGRAMS.None) return {};
  const isLongest = programs === PREVIEW_PROGRAMS.LongestNames;
  const { active, other, ofActive, ofOther } = isLongest ? LONGEST : USUAL;
  return {
    [TABLE_NAME.Programs]: [
      makeProgram({ id: PREVIEW_PROGRAM.Active, name: active }),
      makeProgram({ id: PREVIEW_PROGRAM.Other, name: other, position: 1, isActive: false }),
    ],
    [TABLE_NAME.ProgramWorkouts]: [
      ...makeProgramWorkouts(PREVIEW_PROGRAM.Active, IDS_OF_ACTIVE, ofActive, 1),
      ...makeProgramWorkouts(PREVIEW_PROGRAM.Other, IDS_OF_OTHER, ofOther),
    ],
    [TABLE_NAME.ProgramExercises]: exerciseRows(isLongest ? LONGEST_EXERCISES : EXERCISES),
  };
};
