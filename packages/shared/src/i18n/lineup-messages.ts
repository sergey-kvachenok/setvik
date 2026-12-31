import type { Locale } from '../model/constants';
import type { NamedExercise } from '../model/named-exercise';
import { LINEUP_CHANGE, type LineupChange } from '../program/lineup';
import { formatMessage, type MessageRef } from './format';
import { MESSAGE_KEY } from './keys';
import { listed } from './program-messages';
import { supersetNames } from './workout-messages';

type NameOf = (exercise: NamedExercise) => string;

const changeMessage = (change: LineupChange, nameOf: NameOf): MessageRef => {
  switch (change.kind) {
    case LINEUP_CHANGE.Replaced:
      return {
        key: MESSAGE_KEY.LineupReplaced,
        params: { name: nameOf(change.was), by: nameOf(change.by) },
      };
    case LINEUP_CHANGE.Added:
      return { key: MESSAGE_KEY.LineupAdded, params: { name: nameOf(change.exercise) } };
    case LINEUP_CHANGE.Removed:
      return { key: MESSAGE_KEY.LineupRemoved, params: { name: nameOf(change.exercise) } };
    case LINEUP_CHANGE.Order:
      return { key: MESSAGE_KEY.LineupOrder };
    case LINEUP_CHANGE.Superset:
      return {
        key: MESSAGE_KEY.LineupSuperset,
        params: { names: supersetNames(change.exercises.map(nameOf)) },
      };
    case LINEUP_CHANGE.NoSuperset:
      return {
        key: MESSAGE_KEY.LineupNoSuperset,
        params: { names: supersetNames(change.exercises.map(nameOf)) },
      };
  }
};

/**
 * «Не как в программе: Жим лёжа → Жим гантелей · + Планка · новый порядок» (requirements 5.5), of at least one change
 * (lineupOf); null: there is none.
 */
export const lineupMessage = (
  changes: readonly LineupChange[],
  nameOf: NameOf,
  locale: Locale,
): MessageRef | null =>
  changes.length === 0
    ? null
    : {
        key: MESSAGE_KEY.WorkoutFinishLineup,
        params: {
          changes: listed(
            changes.map((change) => formatMessage(locale, changeMessage(change, nameOf))),
          ),
        },
      };
