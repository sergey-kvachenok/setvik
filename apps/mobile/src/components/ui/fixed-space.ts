/** A space at which a line does not break. */
export const FIXED_SPACE = '\u00A0';

/** The text on one line: «112,5 кг». */
export const unbroken = (text: string): string => text.replaceAll(' ', FIXED_SPACE);
