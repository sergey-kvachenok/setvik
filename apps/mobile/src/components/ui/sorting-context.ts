import { createContext, useContext } from 'react';

/** Of the sortable column around an element; outside of one nothing is dragged. */
export const SortingContext = createContext(false);

/** Whether an element of the column is held: the others show then that they can make room. */
export const useIsSorting = (): boolean => useContext(SortingContext);
