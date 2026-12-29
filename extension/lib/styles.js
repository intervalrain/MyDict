/**
 * Styles of the library, the flashcards and the card on web pages. To add one, add a folder in
 * `styles/` with a `style.css` and the five pictures of the mascot, and a line here.
 * `card` holds the colors of the card on web pages, each for light and dark, and
 * `shape` its border. `words` replaces what is said next to the flashcard.
 */
export const STYLES = [
  {
    id: 'simple',
    label: '簡單',
    card: { bg: ['#ffffff', '#20253a'], text: ['#1b2540', '#eceefa'], muted: ['#5c6580', '#a9b1cc'], line: ['#dfe2ec', '#3b4260'], accent: ['#4f3bd1', '#b3a8ff'], soft: ['#ebe8fd', '#373066'] },
    shape: { width: '1px', radius: '14px' },
  },
  {
    id: 'office',
    label: '商務',
    card: { bg: ['#ffffff', '#212429'], text: ['#1f2630', '#e8eaee'], muted: ['#5a6472', '#a7aeb9'], line: ['#d9dde3', '#3b4048'], accent: ['#1f558f', '#93c0f0'], soft: ['#eaeff6', '#2c333d'] },
    shape: { width: '1px', radius: '8px' },
    words: { ready: '先想一想意思', remembered: '已記得', forgotten: '忘了，稍後再考一次' },
  },
  {
    id: 'animals',
    label: '動物世界',
    card: { bg: ['#fffdf8', '#1d313b'], text: ['#3a261a', '#f4ecdf'], muted: ['#6e5a4b', '#b9c6c8'], line: ['#e6d5ba', '#3a5460'], accent: ['#17607a', '#8fd8e4'], soft: ['#dff1f1', '#274552'] },
    shape: { width: '2px', radius: '24px' },
  },
  {
    id: 'cat',
    label: '手繪貓咪',
    card: { bg: ['#ffffff', '#302c27'], text: ['#3b3230', '#f5eee2'], muted: ['#6d605b', '#c5b9aa'], line: ['#3b3230', '#8d8072'], accent: ['#a8431f', '#ffb58f'], soft: ['#fff1c9', '#4b4130'] },
    shape: { width: '2px', radius: '22px 12px 24px 10px' },
  },
  {
    id: 'cloud',
    label: '手繪雲朵',
    card: { bg: ['#ffffff', '#263241'], text: ['#2f3b52', '#ecf2f8'], muted: ['#5a6880', '#b0bed0'], line: ['#8bb3cf', '#58728c'], accent: ['#1f668f', '#9dd2f2'], soft: ['#e2f1fa', '#33475c'] },
    shape: { width: '2px', radius: '22px' },
  },
  {
    id: 'bear',
    label: '台灣黑熊',
    card: { bg: ['#fffdf7', '#2c2523'], text: ['#26221f', '#f7efe2'], muted: ['#655a50', '#c4b7a8'], line: ['#26221f', '#7d6d62'], accent: ['#b3221f', '#ffa596'], soft: ['#fbe6d8', '#4b2e2a'] },
    shape: { width: '2px', radius: '8px' },
  },
  {
    id: 'boba',
    label: '珍奶鐵窗',
    card: { bg: ['#fffdf7', '#212e27'], text: ['#2b211b', '#f3efe3'], muted: ['#62574c', '#b7c2b6'], line: ['#14684a', '#4f7a66'], accent: ['#14684a', '#8fd9b4'], soft: ['#e3f0e4', '#2d463a'] },
    shape: { width: '2px', radius: '14px' },
  },
  {
    id: 'voyage',
    label: '大航海',
    card: { bg: ['#fbf3df', '#2a1d13'], text: ['#2b1a0f', '#f0dfbd'], muted: ['#5c4126', '#c4a87c'], line: ['#8a6236', '#6e4e2c'], accent: ['#8a1c14', '#f0b94a'], soft: ['#e6cf9f', '#3d2a1a'] },
    shape: { width: '2px', radius: '3px' },
    words: { ready: '揚起船帆，出發尋寶', remembered: '找到寶藏了！', forgotten: '起風浪了，待會再闖一次' },
  },
  {
    id: 'cyber',
    label: '賽博龐克',
    card: { bg: ['#0f1020', '#0f1020'], text: ['#dfe6ff', '#dfe6ff'], muted: ['#8f9bc4', '#8f9bc4'], line: ['#2c3560', '#2c3560'], accent: ['#19e3ff', '#19e3ff'], soft: ['#1a1c36', '#1a1c36'] },
    shape: { width: '1px', radius: '0px' },
    words: { ready: '連線中，讀取記憶', remembered: '記憶寫入完成', forgotten: '訊號中斷，稍後重新連線' },
  },
  {
    id: 'kpop',
    label: 'K-pop',
    card: { bg: ['#ffffff', '#1c1528'], text: ['#16111f', '#f6f0fb'], muted: ['#625a70', '#b5a9c6'], line: ['#d5cedf', '#43355a'], accent: ['#b80f68', '#ff8fc8'], soft: ['#f5e4f0', '#332145'] },
    shape: { width: '1.5px', radius: '10px' },
    words: { ready: '화이팅！準備上台', remembered: '최고！記住了', forgotten: '괜찮아，沒關係，等一下再來一次' },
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

// Never blame anyone for forgetting.
const WORDS = { ready: '一起複習吧', remembered: '記住了，真棒！', forgotten: '沒關係，等一下再看一次' };

/** What a style says next to the flashcard, by mood. */
export const wordsOf = (id) => STYLES.find((s) => s.id === id)?.words ?? WORDS;

/** CSS variables for the card on web pages. */
export function cardVariables(look) {
  const { card, shape } = STYLES.find((s) => s.id === look.style);
  return [
    ...Object.entries(card).map(([name, [light, dark]]) => `--${name}: light-dark(${light}, ${dark});`),
    ...Object.entries(shape).map(([name, value]) => `--${name}: ${value};`),
  ].join(' ');
}
