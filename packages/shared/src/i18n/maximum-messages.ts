import { MAXIMUM_FORMULA, type MaximumShown } from '../exercise/main-measure';
import { dayMessage } from './day-messages';
import type { MessageRef } from './format';
import { MESSAGE_KEY } from './keys';

// «Как считается» of the estimated maximum (requirements 7.3), in the words of the app and with the numbers of the formula.

const { scale, reps: base, mostReps } = MAXIMUM_FORMULA;

/** «Как считается: Расчётный максимум», what ⓘ beside it does. */
export const howMaximumMessage = (): MessageRef => ({
  key: MESSAGE_KEY.MaximumHow,
  params: { name: { key: MESSAGE_KEY.MaximumFull } },
});

/** «Вес × 36 / (37 − повторы)». */
export const maximumRuleMessage = (): MessageRef => ({
  key: MESSAGE_KEY.MaximumRule,
  params: { scale, base },
});

/**
 * «Лучший подход 1 дек: 100×5», «Лучший подход сегодня: 110×5», and of a longer one than the formula takes
 * «Лучший подход 7 дек: 10×15, считается как 10×10». `set` and `countsAs`: as the exercise writes them; null: the set
 * counts as it is.
 */
export const bestSetMessage = (
  localDay: string,
  today: string,
  set: string,
  countsAs: string | null,
): MessageRef => {
  const best =
    localDay === today
      ? { key: MESSAGE_KEY.MaximumBestSetToday, params: { set } }
      : {
          key: MESSAGE_KEY.MaximumBestSet,
          params: { day: dayMessage(localDay, today), set },
        };
  return countsAs === null
    ? best
    : { key: MESSAGE_KEY.MaximumCountsAs, params: { best, set: countsAs } };
};

/** «100 × 36 / (37 − 5) = 112,5 кг»; `maximum`: the number with its unit, as it is shown. */
export const maximumCalculationMessage = (
  { weight, reps, isRounded }: MaximumShown,
  maximum: string,
): MessageRef => ({
  key: isRounded ? MESSAGE_KEY.MaximumRounded : MESSAGE_KEY.MaximumExact,
  params: { weight, scale, base, reps, maximum },
});

/** «Подход длиннее 10 повторов считается как 10: дальше оценка неточная.» */
export const longSetMessage = (): MessageRef => ({
  key: MESSAGE_KEY.MaximumLongSet,
  params: { most: mostReps },
});
