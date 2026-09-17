export const type = {
  size: {
    displayCountdown: 56,
    heading: 32,
    title: 28,
    subtitle: 22,
    body: 17,
    label: 15,
    caption: 13,
    small: 11,
  },
  // Design face names; primitives currently inherit system fallback (native face setup unverified).
  family: { display: 'SF Pro Rounded', bodyIos: 'SF Pro Text', bodyAndroid: 'Roboto', chinese: 'system' },
  weight: { regular: '400', medium: '500', semibold: '600', bold: '700' },
  lineHeightMultiplier: 1.4,
} as const;
