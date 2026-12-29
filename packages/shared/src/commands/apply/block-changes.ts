import { inPlaceOrder } from '../../exercise/place-order';
import { type Block, blockWith, isSuperset, supersetWith } from '../../workout/superset';

// The gestures move the exercises of a workout, and those of a workout of a program, as blocks
// (workout/superset.ts), and rowsInBlocks alone says where they stand. So the places are 0..n-1, a superset is
// never torn, and one of a single exercise is none, whatever the gesture was. Only who asks knows whose rows
// they are: the cards of a workout (workout-blocks.ts), the exercises of a program (program-exercises.ts).

export type Blocks<C> = readonly Block<C>[];
type WithId = { readonly id: string };
/** An exercise at its place in the list of a workout. */
export type PlacedRow = WithId & { readonly position: number; readonly isWithPrevious: boolean };
/** The same, or one that has no place yet. */
type PlacedOrNot = Omit<PlacedRow, 'position'> & { readonly position: number | null };

/** Every row, at the place the blocks give it; one that stands there already is the same object. */
export const rowsAtPlaces = <C extends PlacedOrNot>(blocks: Blocks<C>): readonly C[] =>
  blocks
    .flatMap((block) => block.map((row, at) => ({ row, isWithPrevious: at > 0 })))
    .map(({ row, isWithPrevious }, position) =>
      row.position === position && row.isWithPrevious === isWithPrevious
        ? row
        : { ...row, position, isWithPrevious },
    );

/** Those of them that stood elsewhere. */
export const rowsInBlocks = <C extends PlacedOrNot>(blocks: Blocks<C>): readonly C[] => {
  const before = new Set(blocks.flat());
  return rowsAtPlaces(blocks).filter((row) => !before.has(row));
};

/** The blocks without the rows that `goes` picks. */
export const withoutCards = <C>(blocks: Blocks<C>, goes: (card: C) => boolean): Blocks<C> =>
  blocks.map((block) => block.filter((card) => !goes(card))).filter((block) => block.length > 0);

/** The blocks with a card in the place of another one, or right after it, and in its superset. */
export const withInstead = <C extends PlacedRow>(
  blocks: Blocks<C>,
  old: WithId,
  { card, isAfter }: { readonly card: C; readonly isAfter: boolean },
): Blocks<C> =>
  blocks.flatMap((block): Blocks<C> => {
    if (!block.some(({ id }) => id === old.id)) return [block];
    if (!isSuperset(block)) return isAfter ? [block, [card]] : [[card]];
    return [block.flatMap((one) => (one.id !== old.id ? [one] : isAfter ? [one, card] : [card]))];
  });

/** Which cards an «Отменить» carries of the superset a card is in (supersetWith). */
export const supersetIdsOf = (blocks: Blocks<WithId>, id: string): readonly string[] =>
  supersetWith(blocks, id).map((card) => card.id);

/**
 * The blocks with a card back that left them. `superset` is the one it was in (supersetIdsOf): the card goes
 * back between those of them that are still there, wherever they stand now. Without any it stands alone at the
 * place it had, or after the superset that place is inside of now.
 */
export const withCardBack = <C extends PlacedRow>(
  blocks: Blocks<C>,
  card: C,
  superset: readonly string[],
): Blocks<C> => {
  const others = superset.filter((id) => id !== card.id);
  const home = blocks.find((block) => block.some(({ id }) => others.includes(id)));
  if (home !== undefined) {
    const own = superset.indexOf(card.id);
    const next = home.findIndex(({ id }) => superset.indexOf(id) > own);
    const at = next < 0 ? home.length : next;
    return blocks.map((block) =>
      block === home ? [...block.slice(0, at), card, ...block.slice(at)] : block,
    );
  }
  const starts = blocks.map((_, at) => blocks.slice(0, at).flat().length);
  const next = starts.findIndex((start) => start >= card.position);
  const at = next < 0 ? blocks.length : next;
  return [...blocks.slice(0, at), [card], ...blocks.slice(at)];
};

/**
 * Two exercises in one superset (requirements 5.6): one comes to the end of the superset the other is in, and
 * of two that stand alone the later one comes to the earlier. One that is in another superset leaves it.
 * Null: they are together already, or one of them is not there.
 */
export const joinedBlocks = <C extends PlacedRow>(
  blocks: Blocks<C>,
  id: string,
  withId: string,
): { readonly blocks: Blocks<C>; readonly moved: C } | null => {
  const [own, other] = [blockWith(blocks, id), blockWith(blocks, withId)];
  const card = own.find((one) => one.id === id);
  const withCard = other.find((one) => one.id === withId);
  if (card === undefined || withCard === undefined || own === other) return null;
  const isOwnLater = !isSuperset(own) && card.position > withCard.position;
  const [moved, home] = isSuperset(other) || isOwnLater ? [card, other] : [withCard, own];
  return {
    moved,
    blocks: blocks.flatMap((block): Blocks<C> => {
      if (block === home) return [[...block, moved]];
      return withoutCards([block], (one) => one.id === moved.id);
    }),
  };
};

/** The supersets that an exercise `goes` picks is in, as an «Отменить» carries them. */
export const supersetsWith = <C extends WithId>(
  blocks: Blocks<C>,
  goes: (card: C) => boolean,
): readonly (readonly string[])[] =>
  blocks
    .filter((block) => isSuperset(block) && block.some(goes))
    .map((block) => block.map(({ id }) => id));

/** The blocks with every one of `rows` back, each at its place and in the one of `supersets` it was in. */
export const withCardsBack = <C extends PlacedRow>(
  blocks: Blocks<C>,
  rows: readonly C[],
  supersets: readonly (readonly string[])[],
): Blocks<C> =>
  [...rows]
    .sort(inPlaceOrder)
    .reduce(
      (others, row) =>
        withCardBack(others, row, supersets.find((ids) => ids.includes(row.id)) ?? []),
      blocks,
    );
