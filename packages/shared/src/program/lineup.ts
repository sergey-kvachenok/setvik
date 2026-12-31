import { exerciseKeyOf, type NamedExercise } from '../model/named-exercise';
import type { ProgramExercise } from '../model/program';
import { programRowIdOf, type StandingCard } from '../model/workout';
import { type Block, blocksOf, isSuperset } from '../workout/superset';

// What the exercises of a workout make of the workout of the program it was started from
// (requirements 3.2 «Состав в программу», 5.5). lineupOf alone compares the two: the line of the finish sheet says its
// changes, and the finish writes its blocks, so neither can say or do what the other does not.

/** What is asked of an exercise that stands in the workout, and of one of the program. */
type Card = NamedExercise &
  Pick<StandingCard, 'id' | 'isWithPrevious' | 'programExerciseId' | 'replacedProgramExerciseId'>;
type Row = NamedExercise & Pick<ProgramExercise, 'id' | 'isWithPrevious'>;

/**
 * Where an exercise stands in the program then: the one that has a row there, which stays, or a new one. `replaced`: the
 * one it comes in place of, which is not there any more; null: none.
 */
export type LineupPlace<C, R> = { readonly replaced: R | null } & (
  { readonly isNew: false; readonly row: R } | { readonly isNew: true; readonly card: C }
);

export const LINEUP_CHANGE = {
  Replaced: 'replaced',
  Added: 'added',
  Removed: 'removed',
  /** Those that stay do not stand in the order of the program. */
  Order: 'order',
  Superset: 'superset',
  /** One of the program that is none here. */
  NoSuperset: 'no_superset',
} as const;

/** One difference from the program, with the exercises that its words name. */
export type LineupChange =
  | {
      readonly kind: typeof LINEUP_CHANGE.Replaced;
      readonly was: NamedExercise;
      readonly by: NamedExercise;
    }
  | {
      readonly kind: typeof LINEUP_CHANGE.Added | typeof LINEUP_CHANGE.Removed;
      readonly exercise: NamedExercise;
    }
  | { readonly kind: typeof LINEUP_CHANGE.Order }
  | {
      readonly kind: typeof LINEUP_CHANGE.Superset | typeof LINEUP_CHANGE.NoSuperset;
      readonly exercises: readonly NamedExercise[];
    };

export type Lineup<C, R> = {
  /** The exercises that the workout of the program has then, in their order and supersets. */
  readonly blocks: readonly Block<LineupPlace<C, R>>[];
  /** None: the program has the same already. */
  readonly changes: readonly LineupChange[];
};

/**
 * The cards that count: of all that stand for one exercise of the program, those that came in place of it and itself,
 * the last one that came. The others were replaced with a done set, and are not in the program any more.
 */
const cardsThatCount = <C extends Card>(cards: readonly C[]): ReadonlySet<C> => {
  const lastOf = new Map<string, C>();
  for (const card of cards) {
    const rowId = programRowIdOf(card);
    const other = rowId === null ? undefined : lastOf.get(rowId);
    if (rowId !== null && (other === undefined || card.replacedProgramExerciseId !== null)) {
      lastOf.set(rowId, card);
    }
  }
  return new Set(
    cards.filter((card) => {
      const rowId = programRowIdOf(card);
      return rowId === null || lastOf.get(rowId) === card;
    }),
  );
};

type RowOf<C, R> = ReadonlyMap<C, R>;

/**
 * The row each card keeps in the program, and the row it comes in place of. An exercise that the program has keeps its
 * row wherever it came from: the one it was made of, the one it stands in place of when it is the same exercise, or
 * another one that is left. Only of the rows that no card keeps one is replaced.
 */
const rowsOfCards = <C extends Card, R extends Row>(
  cards: readonly C[],
  rows: readonly R[],
): { readonly kept: RowOf<C, R>; readonly replaced: RowOf<C, R> } => {
  const left = new Set(rows);
  const match = (found: Map<C, R>, isOf: (card: C, row: R) => boolean) => {
    for (const card of cards) {
      const row = found.has(card) ? undefined : [...left].find((one) => isOf(card, one));
      if (row === undefined) continue;
      found.set(card, row);
      left.delete(row);
    }
  };
  const isOfRow = (card: C, row: R) => programRowIdOf(card) === row.id;
  const isSame = (card: C, row: R) => exerciseKeyOf(card) === exerciseKeyOf(row);
  const [kept, replaced] = [new Map<C, R>(), new Map<C, R>()];
  match(kept, (card, row) => isOfRow(card, row) && isSame(card, row));
  match(kept, isSame);
  match(replaced, isOfRow);
  return { kept, replaced };
};

/** The exercise that stands at a place. */
const exerciseAt = (place: LineupPlace<NamedExercise, NamedExercise>): NamedExercise =>
  place.isNew ? place.card : place.row;

/** Whose turn it has in the program: of the one it replaced, or its own. */
const turnOf = ({ replaced, ...place }: LineupPlace<Card, Row>): string =>
  (replaced ?? (place.isNew ? place.card : place.row)).id;

type Superset = { readonly ids: string; readonly exercises: readonly NamedExercise[] };

/** The supersets by who is in them: their order is not asked. */
const supersetsOf = <T>(
  blocks: readonly Block<T>[],
  memberOf: (one: T, block: Block<T>) => { readonly id: string; readonly exercise: NamedExercise },
): readonly Superset[] =>
  blocks.filter(isSuperset).map((block) => {
    const members = block.map((one) => memberOf(one, block));
    const ids = members.map(({ id }) => id).sort();
    return { ids: ids.join(), exercises: members.map(({ exercise }) => exercise) };
  });

const without = (these: readonly Superset[], those: readonly Superset[]): readonly Superset[] =>
  these.filter(({ ids }) => !those.some((other) => other.ids === ids));

const changesOf = <C extends Card, R extends Row>(
  blocks: readonly Block<LineupPlace<C, R>>[],
  rows: readonly R[],
): readonly LineupChange[] => {
  const places = blocks.flat();
  // A new one that replaced none has no turn in the program.
  const there = places.flatMap((place) =>
    place.isNew && place.replaced === null ? [] : [turnOf(place)],
  );
  const keeps = (id: string) => places.some((place) => !place.isNew && place.row.id === id);
  const isOrdered = rows
    .filter(({ id }) => there.includes(id))
    .every(({ id }, at) => id === there[at]);
  const now = supersetsOf(blocks, (place) => ({ id: turnOf(place), exercise: exerciseAt(place) }));
  const was = supersetsOf(blocksOf(rows), (row, block) => {
    const place = places.find((one) => turnOf(one) === row.id);
    // One that came from the same superset is named in it already.
    const isNamed =
      place !== undefined && !place.isNew && place.row !== row && block.includes(place.row);
    return { id: row.id, exercise: place === undefined || isNamed ? row : exerciseAt(place) };
  });
  return [
    ...places.flatMap((place) =>
      place.replaced === null
        ? []
        : [{ kind: LINEUP_CHANGE.Replaced, was: place.replaced, by: exerciseAt(place) }],
    ),
    ...places.flatMap((place) =>
      place.isNew && place.replaced === null
        ? [{ kind: LINEUP_CHANGE.Added, exercise: place.card }]
        : [],
    ),
    ...rows
      .filter(({ id }) => !there.includes(id) && !keeps(id))
      .map((row) => ({ kind: LINEUP_CHANGE.Removed, exercise: row })),
    ...(isOrdered ? [] : [{ kind: LINEUP_CHANGE.Order }]),
    ...without(now, was).map(({ exercises }) => ({ kind: LINEUP_CHANGE.Superset, exercises })),
    ...without(was, now).map(({ exercises }) => ({ kind: LINEUP_CHANGE.NoSuperset, exercises })),
  ];
};

/**
 * The exercises that stand in a workout against those its workout of the program has now, both in their order. An
 * exercise that has a row there keeps it, whatever was done in between: taken out and put in again, or replaced and
 * replaced back. `mayEnter`: whether an exercise the program does not have may come into it; one of the archive may not
 * (requirements 4.9), so the one it came in place of stays, and one that was only added is left out.
 */
export const lineupOf = <C extends Card, R extends Row>(
  cards: readonly C[],
  rows: readonly R[],
  mayEnter: (card: C) => boolean,
): Lineup<C, R> => {
  const counted = cardsThatCount(cards);
  const { kept, replaced: replacedBy } = rowsOfCards([...counted], rows);
  const placesOf = (card: C): readonly LineupPlace<C, R>[] => {
    if (!counted.has(card)) return [];
    const row = kept.get(card);
    const replaced = replacedBy.get(card) ?? null;
    if (row !== undefined) return [{ isNew: false, row, replaced }];
    if (mayEnter(card)) return [{ isNew: true, card, replaced }];
    return replaced === null ? [] : [{ isNew: false, row: replaced, replaced: null }];
  };
  const blocks = blocksOf(cards)
    .map((block) => block.flatMap(placesOf))
    .filter((block) => block.length > 0);
  return { blocks, changes: changesOf(blocks, rows) };
};
