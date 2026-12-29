/**
 * Styles of the library, the flashcards and the card on web pages. To add one, add a folder in
 * `styles/` with a `style.css` and the five pictures of the mascot, and a line here.
 * `card` holds the colors of the card on web pages, each for light and dark.
 */
export const STYLES = [
  {
    id: 'simple',
    label: '簡單',
    card: { bg: ['#ffffff', '#20253a'], text: ['#1b2540', '#eceefa'], muted: ['#5c6580', '#a9b1cc'], line: ['#dfe2ec', '#3b4260'], accent: ['#4f3bd1', '#b3a8ff'], soft: ['#ebe8fd', '#373066'] },
  },
];

export const SCHEMES = [
  { id: '', label: '跟隨系統' },
  { id: 'light', label: '淺色' },
  { id: 'dark', label: '深色' },
];

/** The style and scheme to use for what is stored, which may be missing or from another version. */
export function lookOf(stored) {
  const style = STYLES.find((s) => s.id === stored?.style) ?? STYLES[0];
  const scheme = SCHEMES.some((s) => s.id === stored?.scheme) ? stored.scheme : '';
  return { style: style.id, scheme };
}

/** CSS variables for the card on web pages. */
export const cardColors = (look) => Object.entries(STYLES.find((s) => s.id === look.style).card)
  .map(([name, [light, dark]]) => `--${name}: light-dark(${light}, ${dark});`).join(' ');
