type Placed = { readonly id: string; readonly position: number | null };

const placeOf = ({ position }: Placed): number => position ?? Number.POSITIVE_INFINITY;

/**
 * The order of rows that have a place: the sets of an exercise or of a card, the cards of a workout. By
 * place, those without one last, a tie by id (decisions/commands.md, "Order ties break by id").
 */
export const inPlaceOrder = (a: Placed, b: Placed): number => {
  if (a.position === b.position) return a.id < b.id ? -1 : 1;
  return placeOf(a) - placeOf(b);
};
