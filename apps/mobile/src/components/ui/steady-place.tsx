import type { ReactNode } from 'react';
import { View } from 'react-native';

type Props = {
  /** The key of the one that is seen. */
  readonly shown: string;
  readonly variants: readonly { readonly key: string; readonly node: ReactNode }[];
};

/**
 * One place for variants of different heights: all of them lie in it, as high as the highest, and one is seen, so a
 * change moves nothing under it. What is not seen takes no tap, and TalkBack does not find it.
 */
export const SteadyPlace = ({ shown, variants }: Props) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
    {variants.map(({ key, node }) => {
      const isShown = key === shown;
      return (
        <View
          key={key}
          {...(isShown
            ? {}
            : { 'aria-hidden': true, importantForAccessibility: 'no-hide-descendants' as const })}
          style={{
            // Each begins where the first does.
            width: '100%',
            marginRight: '-100%',
            opacity: isShown ? 1 : 0,
            pointerEvents: isShown ? 'auto' : 'none',
          }}
        >
          {node}
        </View>
      );
    })}
  </View>
);
