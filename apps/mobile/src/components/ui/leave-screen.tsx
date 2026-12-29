import { useFocusEffect } from 'expo-router';

type Props = {
  /** A stable function: it is called once. */
  readonly onLeave: () => void;
};

/** In place of a screen once what it is of is gone, or was never there: it leaves by itself. */
export const LeaveScreen = ({ onLeave }: Props) => {
  useFocusEffect(onLeave);
  return null;
};
