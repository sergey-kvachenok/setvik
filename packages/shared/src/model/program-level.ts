/** For whom a ready program is (requirements 6.5). A mark of the source: the user's copy has none. */
export const PROGRAM_LEVEL = {
  Beginner: 'beginner',
  Intermediate: 'intermediate',
  Advanced: 'advanced',
} as const;
export type ProgramLevel = (typeof PROGRAM_LEVEL)[keyof typeof PROGRAM_LEVEL];

/** The choice of the programs of every level. */
export const ALL_LEVELS = 'all';
