import { type Library, liveLists } from '@/features/library';

/** The groups of the library that have something to put into a workout. */
export const offeredLists = (library: Library): ReturnType<typeof liveLists> =>
  liveLists(library).filter(({ exercises }) => exercises.length > 0);
