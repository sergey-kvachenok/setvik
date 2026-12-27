import { setsAsRecorded } from '../../exercise/exercise-form';
import type { SettingDefaults } from '../../exercise/exercise-settings';
import { isWithinBounds } from '../../exercise/recorded-form';
import type { ExerciseFields, SetValues } from '../../model/exercise';
import { isStanding, NOT_DONE, type StandingCard, type WorkoutSet } from '../../model/workout';
import { setNumbersOf } from '../../workout/card-sets';
import { cardSettingsOf } from '../../workout/entry';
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

/** The sets of a new card: the start values read in its units, none of them done. */
const cardSetsOf = (
  exercise: ExerciseFields,
  sets: readonly (SetValues & { readonly id: string })[],
  defaults: SettingDefaults,
): readonly Omit<WorkoutSet, 'workoutExerciseId'>[] =>
  setsAsRecorded(exercise, sets, defaults).map((set, position) => ({
    id: set.id,
    position,
    ...setNumbersOf(set),
    ...NOT_DONE,
  }));

type NewCard = {
  /** The cards that stand in the workout now, in their order. */
  readonly cards: readonly StandingCard[];
  /** The card and the rows of it, at a place. */
  readonly at: (position: number) => {
    readonly card: StandingCard;
    readonly rows: readonly RowChange[];
  };
};

/** A card that enters the running workout, with what it takes from the library; refused when it may not. */
export const newCardOf = (
  model: ReadModel,
  { sets, ...named }: PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>,
): Found<NewCard> => {
  const running = runningWorkoutOf(model, named.workoutId);
  if (!running.ok) return running;
  const cards = model.getWorkoutExercises(named.workoutId);
  if (cards.some(({ id }) => id === named.id)) return refuse(REFUSAL_REASON.WorkoutCardExists);
  const defaults = model.getSettings();
  if (defaults === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const found = openExerciseOf(model, named);
  if (!found.ok) return found;
  const { exercise } = found;
  // A number of a field the exercise does not record is left out; one out of its bounds is never lost.
  if (!sets.every((set) => isWithinBounds(exercise, set))) {
    return refuse(REFUSAL_REASON.ValueNotRecorded);
  }
  return {
    ok: true,
    cards: cards.filter(isStanding),
    at: (position) => {
      const card = {
        ...named,
        ...cardSettingsOf(exercise, defaults),
        position,
        isWithPrevious: false,
      };
      return { card, rows: newCard(card, cardSetsOf(exercise, sets, defaults)) };
    },
  };
};
