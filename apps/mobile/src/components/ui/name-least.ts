/** The least room for a name beside something else: its own at any name, and what a letter of its longest word takes. */
type NameRoom = { readonly least: number; readonly letter: number };

/** The words of a name, as a line may end after each of them. */
const WORD_END = /[\s-]+/;

/** How wide a name has to be for its longest word to stay whole. */
export const nameLeast = (name: string, { least, letter }: NameRoom): number =>
  Math.max(least, ...name.split(WORD_END).map((word) => word.length * letter));
