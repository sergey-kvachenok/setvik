import {
  type ProgramExercise,
  type SetValues,
  TABLE_NAME,
  WEIGHT_UNIT,
} from '@setvik/shared/model';
import {
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkouts,
  type MemorySeed,
  testUuid,
} from '@setvik/shared/testing';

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

type Planned = Pick<ProgramExercise, 'exerciseSlug' | 'exerciseId'> &
  Partial<Pick<ProgramExercise, 'isWithPrevious' | 'restSec'>> & {
    /** Its own there; without them those of the library. */
    readonly sets?: readonly Partial<SetValues>[];
  };
const catalog = (exerciseSlug: string): Planned => ({ exerciseSlug, exerciseId: null });
const own = (exerciseId: string): Planned => ({ exerciseSlug: null, exerciseId });
const inSuperset = (exercise: Planned): Planned => ({ ...exercise, isWithPrevious: true });

/** Of the one that differs from the library, which has three sets of 60 and 70 kg. */
const OWN_SETS = [12, 10].map((reps) => ({ weight: 65, weightUnit: WEIGHT_UNIT.Kg, reps }));

/** What is in each workout of the active program. */
const EXERCISES: readonly (readonly [string, readonly Planned[]])[] = [
  [
    First,
    [
      own(PREVIEW_EXERCISE.InOwnGroup),
      catalog(PREVIEW_CATALOG.Edited),
      { ...inSuperset(own(PREVIEW_EXERCISE.InGroup)), restSec: 90, sets: OWN_SETS },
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

const exerciseRows = (exercises: typeof EXERCISES) => {
  const rows = exercises.flatMap(([programWorkoutId, planned], at) =>
    planned.map(({ sets = [], ...exercise }, position) => {
      const number = at * 16 + position;
      const id = testUuid(0x150 + number);
      return {
        row: makeProgramExercise({ ...exercise, id, programWorkoutId, position }),
        sets: sets.map((values, place) =>
          makeProgramExerciseSet({
            ...values,
            id: testUuid(0x300 + number * 16 + place),
            programExerciseId: id,
            position: place,
          }),
        ),
      };
    }),
  );
  return {
    [TABLE_NAME.ProgramExercises]: rows.map(({ row }) => row),
    [TABLE_NAME.ProgramExerciseSets]: rows.flatMap(({ sets }) => sets),
  };
};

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
    ...exerciseRows(isLongest ? LONGEST_EXERCISES : EXERCISES),
  };
};
