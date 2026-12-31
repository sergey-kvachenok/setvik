import { MESSAGE_KEY, type MessageKey } from '@setvik/shared/i18n';
import {
  exerciseKeyOf,
  NUMBERS_FROM,
  type NumbersFrom,
  type SetValues,
  type WorkoutExercise,
} from '@setvik/shared/model';
import { programRowOf, setsOfPlan, type SetsOfEach } from '@setvik/shared/program';

import type { AppState } from '@/lib/store/app-state';
import { readShownTimes } from '@/lib/store/history-reader';
import { readExercises, readSetsOfEach } from '@/lib/store/program-selectors';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore, useAppValue } from '@/lib/store/use-app-store';

import { useTimesInProgram } from './use-times-in-program';

/** The times that may be chosen, in the order of the sheet. */
const TIMES: readonly NumbersFrom[] = [NUMBERS_FROM.Last, NUMBERS_FROM.Best];

/** Numbers the sets that are not done may take, or why they may not. */
export type NumbersOffer = {
  /** Null: the program. */
  readonly from: NumbersFrom | null;
  readonly isChosen: boolean;
} & (
  | {
      readonly sets: readonly SetValues[];
      /** The day of the time; null: they are the program's. */
      readonly day: string | null;
    }
  | { readonly sets: null; readonly missing: MessageKey }
);

/** What the program says of the exercise of a card now; null: the card is of none that it has. */
const readPlan = (state: AppState, card: WorkoutExercise): SetsOfEach | null => {
  const programWorkoutId = selectRunningWorkout(state)?.programWorkoutId ?? '';
  const row = programRowOf(card, readExercises(state, programWorkoutId));
  return row === null ? null : readSetsOfEach(state, row.id);
};

/**
 * What the sets of a card that are not done may take their numbers from, all three in the order of the sheet
 * (requirements 3.2, 5.5). For an exercise of the program there are as many as the program has, whichever is chosen. The
 * card has asked for the same times before, so the sheet reads no history.
 */
export const useNumberChoices = (card: WorkoutExercise): readonly NumbersOffer[] => {
  const place = useTimesInProgram(card);
  const plan = useAppValue((state) => readPlan(state, card));
  const isOfProgram = useAppStore(
    (state) => (selectRunningWorkout(state)?.programWorkoutId ?? null) !== null,
  );
  const times = readShownTimes(exerciseKeyOf(card) ?? '', card, place);
  const noTime =
    times === null
      ? MESSAGE_KEY.ErrorSomethingWrong
      : place === undefined
        ? MESSAGE_KEY.ExerciseHistoryNone
        : MESSAGE_KEY.WorkoutNumbersNoneInProgram;
  const ofTimes = TIMES.map((from): NumbersOffer => {
    const time = times?.[from] ?? null;
    const isChosen = card.numbersFrom === from;
    if (time === null) return { from, isChosen, sets: null, missing: noTime };
    const sets = plan === null ? time.sets : setsOfPlan(plan, time, () => '');
    return { from, isChosen, sets, day: time.localDay };
  });
  const ofProgram: NumbersOffer =
    plan === null
      ? {
          from: null,
          isChosen: false,
          sets: null,
          missing: isOfProgram
            ? MESSAGE_KEY.WorkoutNumbersNotInProgram
            : MESSAGE_KEY.WorkoutNumbersNoProgram,
        }
      : {
          from: null,
          isChosen: card.numbersFrom === null,
          sets: setsOfPlan(plan, null, () => ''),
          day: null,
        };
  return [...ofTimes, ofProgram];
};
