import { z } from 'zod';

import { stepChangeSchema } from '../../exercise/step-change';
import { PLANNED_SET_RULES, setNumbersShape, setValuesShape } from '../../model/exercise';
import { EXERCISE_SETS_MAX } from '../../model/exercise-constants';
import { NAMED_EXERCISE_RULES, namedExerciseShape } from '../../model/named-exercise';
import { programExerciseSchema, programWorkoutSchema } from '../../model/program';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import {
  WORKOUT_EXERCISE_RULES,
  workoutExerciseSchema,
  WORKOUT_RULES,
  WORKOUT_SET_RULES,
  WORKOUT_STATE,
  workoutSchema,
  workoutSetSchema,
} from '../../model/workout';
import { hasNoRepeatedSet } from './exercise-form';
import { patchPayload } from './fields';
import { supersetSchema } from './supersets';
import { isOfSets, storedTimersShape, WRONG_TIMER_MESSAGE } from './timers';

/** StartWorkout: the id of the new workout, when it began and the day it was there (localDayOf). */
export const startWorkoutPayloadSchema = z.strictObject(
  workoutSchema.pick({ id: true, startedAt: true, localDay: true }).shape,
);

const whichWorkout = workoutSchema.pick({ id: true }).shape;

/** The last action of a running workout, which always has one (WORKOUT_RULES). */
const lastActionSchema = workoutSchema.shape.lastActionAt.unwrap();

/** ResumeWorkout: which one, and the time of the tap. */
export const resumeWorkoutPayloadSchema = z.strictObject({
  ...whichWorkout,
  resumedAt: lastActionSchema,
});

/**
 * FinishWorkout: which one, and the time of the tap. `isLeft`: the answer «Завершить» to the question of a forgotten
 * workout, which says that the user had left; a paused one was left whatever it says (requirements 5.8).
 */
export const finishWorkoutPayloadSchema = z.strictObject({
  ...whichWorkout,
  finishedAt: workoutSchema.shape.finishedAt.unwrap(),
  isLeft: z.boolean(),
});

/** CancelWorkout: which one. */
export const cancelWorkoutPayloadSchema = z.strictObject(whichWorkout);

/** The sets a card starts with, in their order and in the units they were entered in. */
const startSetsSchema = z
  .array(
    z
      .strictObject({ id: workoutSetSchema.shape.id, ...setValuesShape })
      .superRefine(keepsRowRules(PLANNED_SET_RULES)),
  )
  .min(1)
  .max(EXERCISE_SETS_MAX)
  .superRefine(hasNoRepeatedSet);

/**
 * StartProgramWorkout: the new workout as StartWorkout has it, the workout of a program, and a card for each of
 * its exercises with the sets it starts with and where those are from (programStart).
 */
export const startProgramWorkoutPayloadSchema = z.strictObject({
  ...startWorkoutPayloadSchema.shape,
  programWorkoutId: programWorkoutSchema.shape.id,
  cards: z.array(
    z.strictObject({
      id: workoutExerciseSchema.shape.id,
      programExerciseId: programExerciseSchema.shape.id,
      numbersFrom: workoutExerciseSchema.shape.numbersFrom,
      sets: startSetsSchema,
    }),
  ),
});

/**
 * AddWorkoutExercise: the exercise, what its sets start with and where that is from (startSets). What else the
 * card keeps the applier takes from the library.
 */
const newCardShape = {
  ...workoutExerciseSchema.pick({ id: true, workoutId: true, numbersFrom: true }).shape,
  ...namedExerciseShape,
  sets: startSetsSchema,
};
export const addWorkoutExercisePayloadSchema = z
  .strictObject(newCardShape)
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

/** ReplaceWorkoutExercise: the same, and the card it comes instead of. */
export const replaceWorkoutExercisePayloadSchema = z
  .strictObject({ ...newCardShape, replacedId: workoutExerciseSchema.shape.id })
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

const whichCard = workoutExerciseSchema.pick({ id: true }).shape;

/** RemoveWorkoutExercise: which card. */
export const removeWorkoutExercisePayloadSchema = z.strictObject(whichCard);

/** OrderWorkoutExercises: which workout, and every card that stands in it, in the new order. */
export const orderWorkoutExercisesPayloadSchema = z.strictObject({
  workoutId: workoutSchema.shape.id,
  order: z.array(workoutExerciseSchema.shape.id),
});

/**
 * TakeWorkoutNumbers: which card, the time in the history and its numbers, in the units they were recorded in; null:
 * the numbers of the program. The id of each is for the set it makes where the card has none.
 */
export const takeWorkoutNumbersPayloadSchema = z.strictObject({
  ...whichCard,
  numbersFrom: workoutExerciseSchema.shape.numbersFrom,
  sets: startSetsSchema,
});

/** ChangeWorkoutWeightStep: which card, and the choice in its unit. */
export const changeWorkoutWeightStepPayloadSchema = z.strictObject({
  ...whichCard,
  change: stepChangeSchema,
});

/** AddWorkoutSet: the id of the new set, and of which card it is. */
export const addWorkoutSetPayloadSchema = z.strictObject(
  workoutSetSchema.pick({ id: true, workoutExerciseId: true }).shape,
);

const whichSet = workoutSetSchema.pick({ id: true }).shape;

/** EditWorkoutSet: the numbers of a set that change, in the units of its card. */
export const editWorkoutSetPayloadSchema = patchPayload(whichSet, setNumbersShape);

/** CompleteWorkoutSet: which set, and when it was done. */
export const completeWorkoutSetPayloadSchema = z.strictObject({
  ...whichSet,
  doneAt: workoutSetSchema.shape.doneAt.unwrap(),
});

/** DeleteWorkoutSet: which set. */
export const deleteWorkoutSetPayloadSchema = z.strictObject(whichSet);

/** RestoreWorkoutSet: a set as it was stored, with the rest that followed it. */
export const restoreWorkoutSetPayloadSchema = z
  .strictObject({ ...workoutSetSchema.shape, ...storedTimersShape })
  .superRefine(keepsRowRules(WORKOUT_SET_RULES))
  .refine((payload) => isOfSets(payload, [payload]), { error: WRONG_TIMER_MESSAGE });

const storedCardSetSchema = workoutSetSchema.omit({ workoutExerciseId: true });

/** A card as it is stored with its sets. */
const storedCardSchema = z
  .strictObject({
    ...workoutExerciseSchema.shape,
    sets: z.array(
      z.strictObject(storedCardSetSchema.shape).superRefine(keepsRowRules(WORKOUT_SET_RULES)),
    ),
  })
  .superRefine(keepsRowRules(WORKOUT_EXERCISE_RULES));
export const storedCardsSchema = z.array(storedCardSchema);
export type StoredCard = z.infer<typeof storedCardsSchema>[number];

/** A stored card with its sets. */
export const storedCardOf = (
  card: z.input<typeof workoutExerciseSchema>,
  sets: readonly z.input<typeof storedCardSetSchema>[],
): StoredCard => ({
  ...workoutExerciseSchema.parse(card),
  sets: sets.map((set) => storedCardSetSchema.parse(set)),
});

/**
 * RestoreWorkoutExercise: a card that was taken out or replaced, with its sets and the timer of one, as they
 * were stored, the card that came instead of it and the superset it was in.
 */
export const restoreWorkoutExercisePayloadSchema = z
  .strictObject({
    card: storedCardSchema,
    timer: storedTimersShape.timer,
    replacedById: workoutExerciseSchema.shape.id.nullable(),
    superset: supersetSchema,
  })
  .refine(({ timer, card }) => isOfSets({ timer, endedRest: null }, card.sets), {
    error: WRONG_TIMER_MESSAGE,
  });

const WRONG_CARD_WORKOUT_MESSAGE = 'wrong_card_workout';

/**
 * The circle of a program before a finish: where «Следующая» was, where the finish put it, and which workouts were
 * done in the round; null: it moved nothing.
 */
const circleBeforeSchema = z
  .strictObject({
    programId: programWorkoutSchema.shape.programId,
    fromId: programWorkoutSchema.shape.id,
    toId: programWorkoutSchema.shape.id,
    doneIds: z.array(programWorkoutSchema.shape.id),
  })
  .nullable();
export type CircleBefore = z.infer<typeof circleBeforeSchema>;

/**
 * RestoreWorkout: a running workout with its cards, their sets and the timer of one, as they were stored, and what
 * its finish made of the program.
 */
export const restoreWorkoutPayloadSchema = z
  .strictObject({
    ...workoutSchema.shape,
    state: z.literal(WORKOUT_STATE.Running),
    lastActionAt: lastActionSchema,
    cards: storedCardsSchema,
    ...storedTimersShape,
    circle: circleBeforeSchema,
  })
  .superRefine(keepsRowRules(WORKOUT_RULES))
  .refine(({ id, cards }) => cards.every(({ workoutId }) => workoutId === id), {
    error: WRONG_CARD_WORKOUT_MESSAGE,
  })
  .refine(
    (payload) =>
      isOfSets(
        payload,
        payload.cards.flatMap(({ sets }) => sets),
      ),
    { error: WRONG_TIMER_MESSAGE },
  );
