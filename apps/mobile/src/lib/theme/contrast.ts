// WCAG 2.x relative luminance and contrast ratio, used by the token test and the dev gallery.

const HEX_CHANNELS = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const SRGB_LINEAR_THRESHOLD = 0.03928;

const channel = (hex: string): number => {
  const c = parseInt(hex, 16) / 255;
  return c <= SRGB_LINEAR_THRESHOLD ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (hex: string): number => {
  const m = HEX_CHANNELS.exec(hex);
  const [, r, g, b] = m ?? [];
  if (r === undefined || g === undefined || b === undefined) {
    throw new Error(`Not a #RRGGBB colour: ${hex}`);
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** The colour that is seen when one with an opacity lies on another. */
export const blended = (over: string, ground: string, opacity: number): string =>
  `#${[1, 3, 5]
    .map((at) => {
      const [a, b] = [over, ground].map((hex) => parseInt(hex.slice(at, at + 2), 16));
      return Math.round((a ?? 0) * opacity + (b ?? 0) * (1 - opacity))
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

export const contrastRatio = (a: string, b: string): number => {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
