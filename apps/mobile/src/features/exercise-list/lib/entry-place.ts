/**
 * Where an exercise enters a list, of the running workout or of a program (requirements 5.5, 5.6, 6.2): at its end,
 * instead of the row `replacedId`, or at its end and at once in a superset with `partnerId`.
 */
export type EntryPlace = {
  readonly replacedId: string | null;
  readonly partnerId: string | null;
};

export const AT_THE_END: EntryPlace = { replacedId: null, partnerId: null };
export const insteadOf = (replacedId: string): EntryPlace => ({ ...AT_THE_END, replacedId });
export const inSupersetWith = (partnerId: string): EntryPlace => ({ ...AT_THE_END, partnerId });

/** The place that a form was opened for, by the parameters of its screen. */
export const entryOfParams = ({
  replacedId,
  partnerId,
}: Readonly<Record<string, string | readonly string[] | undefined>>): EntryPlace => ({
  replacedId: typeof replacedId === 'string' ? replacedId : null,
  partnerId: typeof partnerId === 'string' ? partnerId : null,
});
