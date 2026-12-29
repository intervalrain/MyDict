/** The sentence of a day: `day` is a date such as "2026-12-30". The list starts again after its end. */
export function dailySentence(list, day) {
  const [id, text, zh, word] = list[Math.round(Date.parse(`${day}T00:00Z`) / 864e5) % list.length];
  return { text, zh, word, source: `https://tatoeba.org/sentences/show/${id}` };
}

/** Split a sentence into { text, word } parts, where `word` tells the words from what is between them. */
export const wordsIn = (sentence) => sentence.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*|[가-힣]+)/).filter(Boolean)
  .map((text) => ({ text, word: /^[A-Za-z가-힣]/.test(text) }));
