import type { WorkoutSet } from '../model/workout';

// The two kinds of sets of a card (requirements «5.2а»): its warm-ups, and after them the working sets, which are what
// «подход» means wherever nothing more is said (requirements 3.1). A place, a number and a count are within the kind.

type OfKind = Pick<WorkoutSet, 'isWarmUp'>;

/** What says that a set is a working one: the one rule of the code and the queries. */
export const WORKING_SET = { field: 'isWarmUp', is: false } as const satisfies {
  readonly field: keyof OfKind;
  readonly is: boolean;
};

export const workingSetsOf = <S extends OfKind>(sets: readonly S[]): readonly S[] =>
  sets.filter((set) => set[WORKING_SET.field] === WORKING_SET.is);

export const warmUpsOf = <S extends OfKind>(sets: readonly S[]): readonly S[] =>
  sets.filter(({ isWarmUp }) => isWarmUp);

/** What `make` gives of each kind by itself, in the order of a card. */
export const kindByKind = <S extends OfKind, T>(
  sets: readonly S[],
  make: (ofKind: readonly S[]) => readonly T[],
): readonly T[] => [...make(warmUpsOf(sets)), ...make(workingSetsOf(sets))];

export type SetPlace = OfKind & {
  /** From 1. */
  readonly number: number;
  readonly count: number;
};

/** «Разминка 1 из 2», «Подход 3 из 5»: which one a set of a card is of its kind; null: the card has it not. */
export const setPlaceOf = (
  sets: readonly (OfKind & Pick<WorkoutSet, 'id'>)[],
  setId: string,
): SetPlace | null => {
  const set = sets.find(({ id }) => id === setId);
  if (set === undefined) return null;
  const { isWarmUp } = set;
  const kind = isWarmUp ? warmUpsOf(sets) : workingSetsOf(sets);
  return { isWarmUp, number: kind.indexOf(set) + 1, count: kind.length };
};
