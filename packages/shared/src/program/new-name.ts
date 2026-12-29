/**
 * The name of one more program, or of one more workout in it: its number is the next one by the count, and one
 * whose name is taken is passed over (requirements 6.1). `nameOf` writes a number in the language of the app.
 */
export const newNumberedName = (
  names: readonly string[],
  nameOf: (number: number) => string,
): string => {
  const taken = new Set(names);
  let number = names.length + 1;
  while (taken.has(nameOf(number))) number += 1;
  return nameOf(number);
};
