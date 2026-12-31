import { setsAsRecorded } from '../../exercise/exercise-form';
import type { SettingDefaults } from '../../exercise/exercise-settings';
import { isWithinBounds } from '../../exercise/recorded-form';
import type { ExerciseFields, SetValues } from '../../model/exercise';
import {
  type CardSettings,
  isStanding,
  NOT_DONE,
  OF_NO_PROGRAM,
  type StandingCard,
  type WorkoutSet,
} from '../../model/workout';
import { setNumbersOf } from '../../workout/card-sets';
import { cardSettingsOf } from '../../workout/entry';
import { mayWarmUp } from '../../workout/warm-up';
import type { PayloadOf } from '../command';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Found } from './apply-result';
import { newCard } from './card-changes';
import { openExerciseOf } from './library-exercise-of';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { refuse } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';

type StartSet = SetValues & { readonly id: string };

/** The sets of one kind of a new card: the start values read in its units, none of them done. */
const cardSetsOf = (
  exercise: ExerciseFields,
  sets: readonly StartSet[],
  defaults: SettingDefaults,
  isWarmUp: boolean,
): readonly Omit<WorkoutSet, 'workoutExerciseId'>[] =>
  setsAsRecorded(exercise, sets, defaults).map((set, position) => ({
    id: set.id,
    isWarmUp,
    position,
    ...setNumbersOf(set),
    ...NOT_DONE,
  }));

/** Where a new card stands. */
type CardPlace = Pick<StandingCard, 'position' | 'isWithPrevious'>;
type CardAt = { readonly card: StandingCard; readonly rows: readonly RowChange[] };

/**
 * A new card with its sets, at a place: what it is it takes from the library now, and the start values are read in
 * its units. Refused when they are none of the exercise, as a warm-up is of another type.
 */
export const newCardRows = (
  named: Omit<StandingCard, keyof CardPlace | keyof CardSettings>,
  {
    exercise,
    defaults,
    sets,
    warmUp,
  }: {
    readonly exercise: ExerciseFields;
    readonly defaults: SettingDefaults;
    readonly sets: readonly StartSet[];
    readonly warmUp: readonly StartSet[];
  },
): Found<{ readonly at: (place: CardPlace) => CardAt }> => {
  // A number of a field the exercise does not record is left out; one out of its bounds is never lost.
  const isOfExercise = [...warmUp, ...sets].every((set) => isWithinBounds(exercise, set));
  if (!isOfExercise || (warmUp.length > 0 && !mayWarmUp(exercise))) {
    return refuse(REFUSAL_REASON.ValueNotRecorded);
  }
  return {
    ok: true,
    at: (place) => {
      const card = { ...named, ...cardSettingsOf(exercise, defaults), ...place };
      const both = [
        ...cardSetsOf(exercise, warmUp, defaults, true),
        ...cardSetsOf(exercise, sets, defaults, false),
      ];
      return { card, rows: newCard(card, both) };
    },
  };
};

type NewCard = {
  /** The cards that stand in the workout now, in their order. */
  readonly cards: readonly StandingCard[];
  /** The card and the rows of it, at a place. */
  readonly at: (position: number) => CardAt;
};

/**
 * A card that enters the running workout, with what it takes from the library; refused when it may not.
 * `replacedProgramExerciseId`: the exercise of the program it stands in place of; it is of none itself (requirements 3.2).
 */
export const newCardOf = (
  model: ReadModel,
  { sets, warmUp, ...named }: PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>,
  replacedProgramExerciseId: string | null = null,
): Found<NewCard> => {
  const running = runningWorkoutOf(model, named.workoutId);
  if (!running.ok) return running;
  const cards = model.getWorkoutExercises(named.workoutId);
  if (cards.some(({ id }) => id === named.id)) return refuse(REFUSAL_REASON.WorkoutCardExists);
  const defaults = model.getSettings();
  if (defaults === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const found = openExerciseOf(model, named);
  if (!found.ok) return found;
  const card = { ...named, ...OF_NO_PROGRAM, replacedProgramExerciseId };
  const next = newCardRows(card, { exercise: found.exercise, defaults, sets, warmUp });
  if (!next.ok) return next;
  return {
    ok: true,
    cards: cards.filter(isStanding),
    at: (position) => next.at({ position, isWithPrevious: false }),
  };
};
