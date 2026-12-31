import type { Locale } from '../model/constants';
import { MESSAGE_KEY, type MessageKey } from './keys';

// A word that agrees with a whole number: «1 упражнение», «3 упражнения», «5 упражнений». The rules are
// written here because Hermes, which runs the app on the phone, has no Intl.PluralRules.

type PluralForm = 'one' | 'few' | 'many';

/** A word in each form; a language with fewer forms repeats one. */
export type CountedWord = Readonly<Record<PluralForm, MessageKey>>;

/** «1 упражнение», «3 упражнения», «5 упражнений». */
export const EXERCISES: CountedWord = {
  one: MESSAGE_KEY.ExercisesOne,
  few: MESSAGE_KEY.ExercisesFew,
  many: MESSAGE_KEY.ExercisesMany,
};

/** «1 тренировка», «3 тренировки», «11 тренировок». */
export const WORKOUTS: CountedWord = {
  one: MESSAGE_KEY.WorkoutsOne,
  few: MESSAGE_KEY.WorkoutsFew,
  many: MESSAGE_KEY.WorkoutsMany,
};

/** «ещё 1 программа», «ещё 3 программы», «ещё 5 программ». */
export const PROGRAMS: CountedWord = {
  one: MESSAGE_KEY.ProgramsOne,
  few: MESSAGE_KEY.ProgramsFew,
  many: MESSAGE_KEY.ProgramsMany,
};

/** «1 раз», «3 раза», «6 раз». */
export const TIMES: CountedWord = {
  one: MESSAGE_KEY.TimesOne,
  few: MESSAGE_KEY.TimesFew,
  many: MESSAGE_KEY.TimesMany,
};

/** What workouts do when their program is deleted: «1 тренировка удалится», «3 тренировки удалятся». */
export const WILL_BE_DELETED: CountedWord = {
  one: MESSAGE_KEY.WillBeDeletedOne,
  few: MESSAGE_KEY.WillBeDeletedFew,
  many: MESSAGE_KEY.WillBeDeletedMany,
};

/** What they do when their group goes to the archive: «1 упражнение уйдёт», «3 упражнения уйдут». */
export const WILL_GO: CountedWord = {
  one: MESSAGE_KEY.WillGoOne,
  few: MESSAGE_KEY.WillGoFew,
  many: MESSAGE_KEY.WillGoMany,
};

/** Of sets: «сделан 1 из 5 подходов», «сделано 2 из 5 подходов». */
export const DID: CountedWord = {
  one: MESSAGE_KEY.DidOne,
  few: MESSAGE_KEY.DidFew,
  many: MESSAGE_KEY.DidMany,
};

/** «из 1 подхода», «из 5 подходов». */
export const OF_SETS: CountedWord = {
  one: MESSAGE_KEY.OfSetsOne,
  few: MESSAGE_KEY.OfSetsFew,
  many: MESSAGE_KEY.OfSetsMany,
};

/** Of sets: «1 не сделан», «13 не сделаны». */
export const NOT_DONE: CountedWord = {
  one: MESSAGE_KEY.NotDoneOne,
  few: MESSAGE_KEY.NotDoneFew,
  many: MESSAGE_KEY.NotDoneMany,
};

/** What goes along: «вместе с 1 сделанным подходом», «с 2 сделанными подходами». */
export const WITH_DONE_SETS: CountedWord = {
  one: MESSAGE_KEY.WithDoneSetsOne,
  few: MESSAGE_KEY.WithDoneSetsFew,
  many: MESSAGE_KEY.WithDoneSetsMany,
};

/** What stays of a removed exercise: «1 сделанный подход сохранится», «2 сделанных подхода сохранятся». */
export const KEPT_DONE_SETS: CountedWord = {
  one: MESSAGE_KEY.KeptDoneSetsOne,
  few: MESSAGE_KEY.KeptDoneSetsFew,
  many: MESSAGE_KEY.KeptDoneSetsMany,
};

/** «1 подход», «3 подхода», «5 подходов». */
export const SETS: CountedWord = {
  one: MESSAGE_KEY.SetsOne,
  few: MESSAGE_KEY.SetsFew,
  many: MESSAGE_KEY.SetsMany,
};

/** Of the rounds of a superset: «остался 1 круг», «осталось 3 круга». */
export const STAYS: CountedWord = {
  one: MESSAGE_KEY.StaysOne,
  few: MESSAGE_KEY.StaysFew,
  many: MESSAGE_KEY.StaysMany,
};
export const ROUNDS: CountedWord = {
  one: MESSAGE_KEY.RoundsOne,
  few: MESSAGE_KEY.RoundsFew,
  many: MESSAGE_KEY.RoundsMany,
};

/** 2–4, 22–24, …, but not 12–14: the same in Russian and Polish. */
const isFew = (count: number): boolean => {
  const units = count % 10;
  const tens = Math.floor(count / 10) % 10;
  return units >= 2 && units <= 4 && tens !== 1;
};

const FORM_OF: Readonly<Record<Locale, (count: number) => PluralForm>> = {
  en: (count) => (count === 1 ? 'one' : 'many'),
  ru: (count) => {
    if (count % 10 === 1 && count % 100 !== 11) return 'one';
    return isFew(count) ? 'few' : 'many';
  },
  pl: (count) => {
    if (count === 1) return 'one';
    return isFew(count) ? 'few' : 'many';
  },
};

/** The form of `word` for `count`, a whole number. */
export const countedWordKey = (locale: Locale, count: number, word: CountedWord): MessageKey =>
  word[FORM_OF[locale](count)];
