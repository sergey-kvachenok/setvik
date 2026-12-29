const NEW_LINE = /\r?\n/g;

/** The text of a name, typed or pasted: it has no line of its own making (requirements 6.1). */
export const inOneParagraph = (text: string): string => text.replace(NEW_LINE, ' ');
