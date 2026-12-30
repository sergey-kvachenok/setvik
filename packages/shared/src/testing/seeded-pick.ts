// The picks of random gestures: the same for the same seed.

/** Gives the next number below `n` of a Lehmer generator started with `seed`. */
export const seededPick = (seed: number): ((n: number) => number) => {
  let state = seed;
  return (n) => (state = (state * 48_271) % 2_147_483_647) % n;
};
