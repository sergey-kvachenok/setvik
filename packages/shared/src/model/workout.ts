import { z } from 'zod';

import { cardioFlagsShape } from './cardio-fields';
import { DISTANCE_UNIT, WEIGHT_UNIT } from './constants';
import {
  OWN_STEP_RULE,
  setNumbersShape,
  setPlaceSchema,
  SIDE_FIELDS,
  SIDE_REPS_RULES,
  weightStepSchema,
} from './exercise';
import { EXERCISE_TYPE, NUMBERS_FROM, SET_TIMER_MODE, SIDES } from './exercise-constants';
import { NAMED_EXERCISE_RULES, namedExerciseShape } from './named-exercise';
import { STARTED_FROM_RULES, startedFromShape } from './program';
import {
  localDaySchema,
  pausedSecondsSchema,
  placeSchemaOf,
  restSecondsSchema,
  takenRestSchema,
  timestampSchema,
  uuidSchema,
} from './row-fields';
import { SUPERSET_MARK_RULE, supersetMarkShape } from './superset-mark';
import type { RowRule } from './table-shape/row-rules';

// A workout, the exercises in it and their sets as they are stored (requirements 3.2;
// decisions/data-model.md, "Entities"). A row of an exercise in a workout is its card.

const WRONG_CARD_PLACE_MESSAGE = 'wrong_card_place';

/** What a workout is, apart from its times (decisions/data-model.md, "A workout is a row"). */
export const WORKOUT_STATE = { Running: 'running', Finished: 'finished' } as const;

/** A workout; at most one runs. */
export const workoutSchema = z.object({
  id: uuidSchema,
  state: z.enum(WORKOUT_STATE),
  startedAt: timestampSchema,
  /** Unknown too for a finished one, when the clock was set back before its start. */
  finishedAt: timestampSchema.nullable(),
  /** The day it was where the phone was when the workout began; nothing moves it later. */
  localDay: localDaySchema,
  /** The sum of its pauses, which are not in its time (requirements 5.8). */
  pausedSec: pausedSecondsSchema,
  /** When something was last done in it; it is asked only of the one that runs (workout/activity.ts). */
  lastActionAt: timestampSchema.nullable(),
  ...startedFromShape,
});
export type Workout = z.infer<typeof workoutSchema>;

/** What says that a workout runs: the one rule of the code, the index and the queries. */
export const RUNNING = {
  field: 'state',
  is: WORKOUT_STATE.Running,
} as const satisfies { readonly field: keyof Workout; readonly is: Workout['state'] };

/** The workout that runs: WORKOUT_RULES say that it has its last action. */
export type RunningWorkout = Workout & { readonly lastActionAt: string };

export const isRunning = (workout: Workout): workout is RunningWorkout =>
  workout[RUNNING.field] === RUNNING.is;

/** What says that a workout is of the history. */
export const FINISHED = {
  field: RUNNING.field,
  is: WORKOUT_STATE.Finished,
} as const satisfies { readonly field: keyof Workout; readonly is: Workout['state'] };

export const isFinished = (workout: Pick<Workout, typeof FINISHED.field>): boolean =>
  workout[FINISHED.field] === FINISHED.is;

/**
 * A running workout has no end, and it alone says when something was last done in it. An end before the start is
 * a wrong row, whoever wrote it.
 */
export const WORKOUT_RULES: readonly RowRule<keyof Workout>[] = [
  { when: RUNNING.field, is: RUNNING.is, field: 'finishedAt', must: 'empty' },
  { when: RUNNING.field, is: RUNNING.is, field: 'lastActionAt', must: 'set' },
  { when: FINISHED.field, is: FINISHED.is, field: 'lastActionAt', must: 'empty' },
  { field: 'finishedAt', notBefore: 'startedAt' },
  ...STARTED_FROM_RULES,
];

/**
 * How the sets of a card are read and stepped, and the rest after each of them. It is what the library said
 * when the exercise entered the workout, and does not follow it afterwards; nothing is left to resolve.
 */
const cardSettingsShape = {
  type: z.enum(EXERCISE_TYPE),
  ...cardioFlagsShape,
  /** The units of every number of the sets. */
  weightUnit: z.enum(WEIGHT_UNIT),
  distanceUnit: z.enum(DISTANCE_UNIT),
  /** Of the offered steps, in `weightUnit`; the one to return to while the own step is chosen. */
  weightStep: weightStepSchema,
  /** The own step, in `weightUnit`; kept while another one is chosen. */
  ownWeightStep: weightStepSchema.nullable(),
  usesOwnWeightStep: z.boolean(),
  /** The planned rest after a set. */
  restSec: restSecondsSchema,
  /** What the timer of a set does at the end of the planned time; the switch of the card changes it. */
  timerMode: z.enum(SET_TIMER_MODE),
  /** Which numbers of repetitions its sets have; the switch of the card changes it, and the library with it. */
  sides: z.enum(SIDES),
};
export type CardSettings = z.infer<z.ZodObject<typeof cardSettingsShape>>;

export const workoutExerciseSchema = z.object({
  id: uuidSchema,
  workoutId: uuidSchema,
  /**
   * Null: the exercise was taken out of the running workout and is there only for its done sets, which go to
   * the history (isStanding). In a finished workout every card has a place.
   */
  position: placeSchemaOf(WRONG_CARD_PLACE_MESSAGE).nullable(),
  ...supersetMarkShape,
  ...namedExerciseShape,
  /**
   * The exercise of the program it was made of at the start; null: of none. No reference, as the workout of the
   * program on a workout is none: it stays when that row is gone.
   */
  programExerciseId: uuidSchema.nullable(),
  /**
   * The exercise of the program it stands in place of; null: of none. Of one that was replaced again it is the same one,
   * and the one that was put in by hand passes none on. No reference, as above.
   */
  replacedProgramExerciseId: uuidSchema.nullable(),
  /** The hint of more weight was answered here, by either button, and is not offered again (requirements 5.2). */
  isWeightHintAnswered: z.boolean(),
  ...cardSettingsShape,
  /**
   * Where its numbers were taken from last, whatever was changed in them since; null: from no time in the history,
   * so of an exercise of the program from the program (programRowOf).
   */
  numbersFrom: z.enum(NUMBERS_FROM).nullable(),
});
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;

/** What a card says of the program when it has nothing to do with it. */
export const OF_NO_PROGRAM = {
  programExerciseId: null,
  replacedProgramExerciseId: null,
  isWeightHintAnswered: false,
} as const satisfies Partial<WorkoutExercise>;

/** A card with a place: the ones the user sees and does. */
/** The exercise of the program a card is there for: the one it was made of, or came in place of; null: none. */
export const programRowIdOf = ({
  programExerciseId,
  replacedProgramExerciseId,
}: Pick<WorkoutExercise, 'programExerciseId' | 'replacedProgramExerciseId'>): string | null =>
  programExerciseId ?? replacedProgramExerciseId;

export type StandingCard = WorkoutExercise & { readonly position: number };

/** Whether the exercise stands in its workout, and was not taken out of it (requirements 5.5). */
export const isStanding = (card: WorkoutExercise): card is StandingCard => card.position !== null;

export const WORKOUT_EXERCISE_RULES: readonly RowRule<keyof WorkoutExercise>[] = [
  ...NAMED_EXERCISE_RULES,
  OWN_STEP_RULE,
  SUPERSET_MARK_RULE,
  // One that was made of an exercise of the program stands in place of none, and it alone is offered more weight.
  { when: 'programExerciseId', field: 'replacedProgramExerciseId', must: 'empty' },
  { when: 'isWeightHintAnswered', field: 'programExerciseId', must: 'set' },
];

/**
 * A set of a card: its numbers, in the units of the card, when it was done and the rest before it. The warm-ups of a card
 * stand before its working sets.
 */
export const workoutSetSchema = z.object({
  id: uuidSchema,
  workoutExerciseId: uuidSchema,
  /** A warm-up (requirements «5.2а»), and not a working set. */
  isWarmUp: z.boolean(),
  /** Among the sets of its kind. */
  position: setPlaceSchema,
  ...setNumbersShape,
  /** It alone says that the set is done. */
  isDone: z.boolean(),
  /**
   * The time of the first «Готово», which no later edit moves; null: the set is not done, or it is not known when it was
   * (requirements 7.1).
   */
  doneAt: timestampSchema.nullable(),
  /** The rest taken before it; null: there was none, or it is not known. */
  restBeforeSec: takenRestSchema.nullable(),
  /** That rest was counted up to «Готово», so the set itself is in it (requirements 5.3 «примерно»). */
  isRestApproximate: z.boolean(),
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

/** A rest is recorded with the set that was done after it, at a time that is known. In which kind of repetitions a set is: cardOfSet. */
export const WORKOUT_SET_RULES: readonly RowRule<keyof WorkoutSet>[] = [
  { when: 'doneAt', field: 'isDone', must: 'set' },
  { when: 'restBeforeSec', field: 'doneAt', must: 'set' },
  { when: 'isRestApproximate', field: 'restBeforeSec', must: 'set' },
  ...SIDE_REPS_RULES,
  // A done set counts with both of its sides; before «Готово» one alone may be entered.
  { when: 'isDone', allOrNone: SIDE_FIELDS },
];

/** What a set holds of the rest before it when none is recorded. */
export const NO_REST_BEFORE = {
  restBeforeSec: null,
  isRestApproximate: false,
} as const satisfies Partial<WorkoutSet>;

/** What only «Готово» writes, in a set that is not done. */
export const NOT_DONE = {
  isDone: false,
  doneAt: null,
  ...NO_REST_BEFORE,
} as const satisfies Partial<WorkoutSet>;
/** What a set holds that was done, and nobody knows when: one added to a workout of the history (requirements 7.1). */
export const DONE_SOMETIME = { ...NOT_DONE, isDone: true } as const satisfies Partial<WorkoutSet>;
/** What «Готово» says of a set: when it was, and the rest before it. */
export type SetDone = { readonly doneAt: string } & Pick<WorkoutSet, keyof typeof NO_REST_BEFORE>;
