import { z } from 'zod';

import { stepChangeSchema } from '../../exercise/step-change';
import { hasNoDuplicates } from '../../model/catalog-seed';
import {
  exerciseSettingsShape,
  givenValuesShape,
  PLANNED_SET_RULES,
  setNumbersShape,
  SIDE_REPS_RULES,
} from '../../model/exercise';
import { exerciseEditsSchema } from '../../model/exercise-edits';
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
import { isDoneWithoutReps } from '../../workout/card-sets';
import { WARM_UP_SETS } from '../../workout/warm-up';
import { formSetsSchema, hasNoRepeatedSet, WRONG_FORM_MESSAGE } from './exercise-form';
import { patchPayload } from './fields';
import { storedProgramExercisesSchema, WRONG_WORKOUT_MESSAGE } from './program-exercises';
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

/** ReopenWorkout: a workout of the history runs again, and when the user said so. */
export const reopenWorkoutPayloadSchema = z.strictObject({
  ...whichWorkout,
  reopenedAt: lastActionSchema,
});

/**
 * What the exercises of the workout would be in its program if they are new there: the id of the row of each, and the
 * sets of its own (setsOfCardInProgram). Which of them are new only the applier says (lineupOf).
 */
const newInProgramSchema = z.array(
  z.strictObject({
    cardId: workoutExerciseSchema.shape.id,
    id: programExerciseSchema.shape.id,
    sets: formSetsSchema,
  }),
);
export type NewInProgram = z.infer<typeof newInProgramSchema>;

/**
 * FinishWorkout: which one, and the time of the tap. `isLeft`: the answer «Завершить» to the question of a forgotten
 * workout, which says that the user had left; a paused one was left whatever it says (requirements 5.8). `lineup`:
 * «Записать эти изменения в программу», with each exercise that stands in the workout; null: the program stays.
 */
export const finishWorkoutPayloadSchema = z.strictObject({
  ...whichWorkout,
  finishedAt: workoutSchema.shape.finishedAt.unwrap(),
  isLeft: z.boolean(),
  lineup: newInProgramSchema.nullable(),
});

/** CancelWorkout, and DeleteWorkout of a finished one: which one. */
export const cancelWorkoutPayloadSchema = z.strictObject(whichWorkout);
export const deleteWorkoutPayloadSchema = z.strictObject(whichWorkout);

const startSetSchema = z
  .strictObject({ id: workoutSetSchema.shape.id, ...givenValuesShape })
  .superRefine(keepsRowRules([...PLANNED_SET_RULES, ...SIDE_REPS_RULES]));

/** The warm-up a card starts with, the same way; it may have none. */
const startWarmUpSchema = z.array(startSetSchema).superRefine(hasNoRepeatedSet);

/** The working sets a card starts with, in their order and in the units they were entered in. */
const startSetsSchema = z
  .array(startSetSchema)
  .min(1)
  .max(EXERCISE_SETS_MAX)
  .superRefine(hasNoRepeatedSet);

/** A new card: its id, what its sets start with and where that is from. */
const startCardShape = {
  ...workoutExerciseSchema.pick({ id: true, numbersFrom: true }).shape,
  sets: startSetsSchema,
  warmUp: startWarmUpSchema,
};

/**
 * StartProgramWorkout: the new workout as StartWorkout has it, the workout of a program, and a card for each of
 * its exercises (programStart).
 */
export const startProgramWorkoutPayloadSchema = z.strictObject({
  ...startWorkoutPayloadSchema.shape,
  programWorkoutId: programWorkoutSchema.shape.id,
  cards: z.array(
    z.strictObject({ ...startCardShape, programExerciseId: programExerciseSchema.shape.id }),
  ),
});

/** RepeatWorkout: the same of a workout of the history and the cards of that one (startSets). */
export const repeatWorkoutPayloadSchema = z.strictObject({
  ...startWorkoutPayloadSchema.shape,
  pastWorkoutId: workoutSchema.shape.id,
  cards: z.array(z.strictObject({ ...startCardShape, pastCardId: workoutExerciseSchema.shape.id })),
});

/**
 * AddWorkoutExercise: the exercise, what its sets start with and where that is from (startSets). What else the
 * card keeps the applier takes from the library.
 */
const newCardShape = {
  ...startCardShape,
  workoutId: workoutExerciseSchema.shape.workoutId,
  ...namedExerciseShape,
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

/** RaiseWorkoutWeights and HideWeightHint, the two answers to the hint of more weight: which card. */
export const raiseWorkoutWeightsPayloadSchema = z.strictObject(whichCard);
export const hideWeightHintPayloadSchema = z.strictObject(whichCard);

const setWeightSchema = workoutSetSchema.shape.weight.unwrap();

/** The «Отменить» of the first: which card, and the weight each of its sets had and got, in the unit of the card. */
export const undoRaiseWorkoutWeightsPayloadSchema = z.strictObject({
  ...whichCard,
  sets: z.array(
    z.strictObject({
      id: workoutSetSchema.shape.id,
      had: setWeightSchema,
      got: setWeightSchema,
    }),
  ),
});

/** ChangeWorkoutWeightStep: which card, and the choice in its unit. */
export const changeWorkoutWeightStepPayloadSchema = z.strictObject({
  ...whichCard,
  change: stepChangeSchema,
});

/**
 * ChangeWorkoutSides: which card, the choice, and an id for the first row of edits that a catalog exercise may get in the
 * library with it (requirements 5.5).
 */
export const changeWorkoutSidesPayloadSchema = z.strictObject({
  ...workoutExerciseSchema.pick({ id: true, sides: true }).shape,
  editsId: exerciseEditsSchema.shape.id,
});

/**
 * The «Отменить» of «Вместе»: which card, the sides of each of its sets not done as they were, and what the library said of
 * the exercise in which row of edits; null: nothing was written there.
 */
export const undoChangeWorkoutSidesPayloadSchema = z.strictObject({
  ...whichCard,
  sets: z.array(
    z.strictObject(workoutSetSchema.pick({ id: true, repsLeft: true, repsRight: true }).shape),
  ),
  library: z
    .strictObject({ sides: exerciseSettingsShape.sides, editsId: exerciseEditsSchema.shape.id })
    .nullable(),
});

/** AddWorkoutSet: the id of the new set, and of which card it is. */
export const addWorkoutSetPayloadSchema = z.strictObject(
  workoutSetSchema.pick({ id: true, workoutExerciseId: true }).shape,
);

/** AddWarmUp: which card, and an id for each set there may be, in their order (WARM_UP_SETS). */
export const addWarmUpPayloadSchema = z.strictObject({
  ...whichCard,
  setIds: z
    .array(workoutSetSchema.shape.id)
    .length(WARM_UP_SETS.length)
    .refine(hasNoDuplicates, { error: WRONG_FORM_MESSAGE.RepeatedSet }),
});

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

const DONE_WITHOUT_REPS_MESSAGE = 'done_without_reps';

/** A card as it is stored with its sets, each done one with the repetitions that say its kind. */
export const storedCardSchema = z
  .strictObject({
    ...workoutExerciseSchema.shape,
    sets: z.array(
      z.strictObject(storedCardSetSchema.shape).superRefine(keepsRowRules(WORKOUT_SET_RULES)),
    ),
  })
  .superRefine(keepsRowRules(WORKOUT_EXERCISE_RULES))
  .refine((card) => !card.sets.some((set) => isDoneWithoutReps(card, set)), {
    error: DONE_WITHOUT_REPS_MESSAGE,
  });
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

/** Whether every card of a workout is of it. */
const hasOwnCards = ({
  id,
  cards,
}: {
  readonly id: string;
  readonly cards: readonly StoredCard[];
}): boolean => cards.every(({ workoutId }) => workoutId === id);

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

/** The exercises a workout of a program had before a finish wrote others to it; null: it wrote none. */
const lineupBeforeSchema = z
  .strictObject({
    programWorkoutId: programWorkoutSchema.shape.id,
    exercises: storedProgramExercisesSchema,
  })
  .refine(
    ({ programWorkoutId, exercises }) =>
      exercises.every((row) => row.programWorkoutId === programWorkoutId),
    { error: WRONG_WORKOUT_MESSAGE },
  )
  .nullable();
export type LineupBefore = z.infer<typeof lineupBeforeSchema>;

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
    lineup: lineupBeforeSchema,
  })
  .superRefine(keepsRowRules(WORKOUT_RULES))
  .refine(hasOwnCards, { error: WRONG_CARD_WORKOUT_MESSAGE })
  .refine(
    (payload) =>
      isOfSets(
        payload,
        payload.cards.flatMap(({ sets }) => sets),
      ),
    { error: WRONG_TIMER_MESSAGE },
  );

/** RestoreDeletedWorkout: a finished workout with its cards and their sets, as they were stored. */
export const restoreDeletedWorkoutPayloadSchema = z
  .strictObject({
    ...workoutSchema.shape,
    state: z.literal(WORKOUT_STATE.Finished),
    cards: storedCardsSchema,
  })
  .superRefine(keepsRowRules(WORKOUT_RULES))
  .refine(hasOwnCards, { error: WRONG_CARD_WORKOUT_MESSAGE });
