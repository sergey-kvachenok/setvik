import { createStore } from 'zustand/vanilla';

// Which history it is: another number whenever a workout of it may be another one, a new one or gone. The store holds
// none of the history (state-model.md), so a screen of it reads its rows again when this changes (useHistoryVersion).

export const historyVersionStore = createStore<{ readonly version: number }>()(() => ({
  version: 0,
}));

export const noteHistoryChanged = (): void => {
  historyVersionStore.setState(({ version }) => ({ version: version + 1 }));
};
