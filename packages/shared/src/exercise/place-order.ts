type Placed = {
  readonly id: string;
  readonly position: number | null;
  /** Of a set of a card, whose place is among those of its kind. */
  readonly isWarmUp?: boolean;
};

const placeOf = ({ position }: Placed): number => position ?? Number.POSITIVE_INFINITY;

/**
 * The order of rows that have a place: the sets of an exercise or of a card, the cards of a workout. By
 * place, those without one last, a tie by id (decisions/commands.md, "Order ties break by id"); the warm-ups of a card
 * go before its working sets.
 */
export const inPlaceOrder = (a: Placed, b: Placed): number => {
  if ((a.isWarmUp ?? false) !== (b.isWarmUp ?? false)) return a.isWarmUp === true ? -1 : 1;
  if (a.position === b.position) return a.id < b.id ? -1 : 1;
  return placeOf(a) - placeOf(b);
};
