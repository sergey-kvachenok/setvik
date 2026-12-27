import { useWindowDimensions } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

/** Whether «Удалить» of a set that is timed has room in the corner, beside the name in the middle. */
export const useIsDeleteInCorner = (): boolean => {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale >= useTheme().theme.layout.workout.timed.remove.cornerFrom;
};
