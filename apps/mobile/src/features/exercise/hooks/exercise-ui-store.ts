import { create } from 'zustand';

// What the form of an exercise is told by a gesture made outside it. Not stored.

/** How often the «Отменить» of a save or a reset gave each exercise back as it was, by its key: a slug or an id. */
const useRestored = create<Readonly<Record<string, number>>>()(() => ({}));

/** The exercise is as it was: a form of it that was opened after the save or the reset opens again. */
export const noteRestored = (key: string): void => {
  useRestored.setState((times) => ({ [key]: (times[key] ?? 0) + 1 }));
};

/** Another number after each time the exercise was given back as it was. */
export const useTimesRestored = (id: string): number => useRestored((times) => times[id] ?? 0);
