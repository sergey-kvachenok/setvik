import { useWindowDimensions } from 'react-native';

/** By how much the system font makes a text larger, for the room around one; a smaller font takes none away. */
export const useFontGrowth = (): number => Math.max(useWindowDimensions().fontScale, 1);
