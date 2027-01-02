import { DEFAULT_PERIOD, type Period } from '@setvik/shared/workout';
import { create } from 'zustand';

// The period of «Прогресс», one for all its screens (requirements 7.1). Not stored: a start of the app begins with the default one.

const useProgressUi = create<{ readonly period: Period }>()(() => ({ period: DEFAULT_PERIOD }));

export const usePeriod = (): Period => useProgressUi(({ period }) => period);

export const choosePeriod = (period: Period): void => {
  useProgressUi.setState({ period });
};
