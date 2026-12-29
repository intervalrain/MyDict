/** Finds the dictionary form of a Japanese word as it stands in a text: 食べました -> 食べる, 高かった -> 高い. */

/** What a Japanese word is written with. The text to look up is a run of it, since there are no spaces. */
export const JAPANESE = /[々〆ヶぁ-ゖァ-ヺー㐀-鿿Ａ-Ｚａ-ｚ０-９]/;
const RUN = /^[々〆ヶぁ-ゖァ-ヺー㐀-鿿Ａ-Ｚａ-ｚ０-９]{1,40}$/;
const LONGEST = 16;

/** The file that holds a word. */
export const shardOf = (word) => word.charCodeAt(0) % 32;

// What follows the stem of a verb. All of it belongs to the word that is looked up.
// て also takes in the short forms of ている: 知ってます, してた.
const TA = '(?:た[らり]?|て(?:る|た|ます|ました|ません|ない)?|ちゃ[ういっ]?)';
const DA = '(?:だ[らり]?|で(?:る|た|ます|ました|ません|ない)?|じゃ[ういっ]?)';
const MASU = '(?:ま(?:す|した?|せんでした|せん|しょう?)|た(?:い|かった|く)|そう|ながら|なさい|すぎ|やす[いく]|にく[いく]|に(?=行|来|い[くきっ])|)';
const NAI = '(?:な(?:い|かった|く|けれ|きゃ|さ(?!い))|ず|ぬ|ん)';
const MORE = `(?:れば|る|${TA}|${NAI}|ば|よう|ろ|${MASU})`; // after れる, せる and the like, which are inflected themselves
// The vowels of the last sound of the stem: 書か, 書き, 書け, 書こ and the one before て.
const ROWS = {
  う: 'わいえおっ', く: 'かきけこい', ぐ: 'がぎげごい', す: 'さしせそし', つ: 'たちてとっ', ぬ: 'なにねのん', ぶ: 'ばびべぼん', む: 'まみめもん', る: 'らりれろっ',
};
const GODAN = {};
for (const [end, [a, i, e, o, t]] of Object.entries(ROWS)) {
  GODAN[a] = [...(GODAN[a] ?? []), [end, new RegExp(`^(?:${NAI}|(?:れ|せ)${MORE})`)]];
  GODAN[i] = [...(GODAN[i] ?? []), [end, new RegExp(`^${MASU}`)]];
  GODAN[e] = [...(GODAN[e] ?? []), [end, new RegExp(`^(?:ば|${MORE})`)]];
  GODAN[o] = [...(GODAN[o] ?? []), [end, /^う/]];
  GODAN[t] = [...(GODAN[t] ?? []), [end, new RegExp(`^${['ぐ', 'ぬ', 'ぶ', 'む'].includes(end) ? DA : TA}`)]];
}
const ICHIDAN = new RegExp(`^(?:(?:られ|させ|れ)${MORE}|${TA}|${NAI}|れば|よう?|ろ|${MASU})`);
const ADJECTIVE = /^(?:かった(?:ら|り)?|く(?:て|な(?:い|かった|る|り|っ))?|ければ|さ|そう|すぎ)/;
const SURU = new RegExp(`^(?:し(?:${TA}|${NAI}|よう|ろ|${MASU})|さ(?:れ|せ)${MORE}|せ(?:ず|よ)|すれば)`);
const KURU = new RegExp(`^(?:${TA}|${NAI}|(?:られ|させ)${MORE}|い|よう|れば|${MASU})`);

/** The forms of a verb or adjective at the start of a text: [dictionary form, class, length]. */
function* inflected(text) {
  const be = /^(?:だ(?:った(?:ら|り)?|ろう)|で(?:した(?:ら)?|しょう))/.exec(text);
  if (be) yield [be[0][0] === 'だ' ? 'だ' : 'です', '', be[0].length];
  const suru = SURU.exec(text);
  if (suru) yield ['する', 's', suru[0].length];
  if (/^(?:き(?:て|た|ま)|こ(?:な[いかくけ]|られ|よう|い)|くれば)/.test(text)) yield ['くる', 'k', 1 + KURU.exec(text.slice(1))[0].length];
  if (text[0] === '来') {
    const m = KURU.exec(text.slice(1));
    if (m) yield ['来る', 'k', 1 + m[0].length];
  }
  for (let n = Math.min(text.length, 8); n > 0; n--) {
    const head = text.slice(0, n);
    const rest = text.slice(n);
    const one = ICHIDAN.exec(rest);
    // A stem alone, such as 食べ, is also a form. The stem of one kana is not: み, い.
    if (one && (one[0] || n > 1 || /[㐀-鿿]/.test(head))) yield [`${head}る`, '1', n + one[0].length];
    const adjective = ADJECTIVE.exec(rest);
    if (adjective) yield [`${head}い`, 'i', n + adjective[0].length];
    if (n > 1) {
      const shi = SURU.exec(rest);
      if (shi) yield [`${head}する`, 's', n + shi[0].length];
      const base = head.slice(0, -1);
      for (const [end, after] of GODAN[head.at(-1)] ?? []) {
        const m = after.exec(rest);
        if (m) yield [base + end, '5', n + m[0].length];
      }
      // The one irregular 行く.
      if (/(?:行|い)っ$/.test(head) && new RegExp(`^${TA}`).test(rest)) yield [`${base}く`, '5', n + new RegExp(`^${TA}`).exec(rest)[0].length];
    }
  }
}

const own = (data, key) => (Object.hasOwn(data, key) ? data[key] : null);

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
const PARTICLE = /^[はがをにでとものへ]$/;

/** Where the words of a text may end, as the browser sees it. It keeps は + か from being 墓. */
function boundaries(text) {
  const ends = new Set([...segmenter.segment(text)].map((s) => s.index + s.segment.length));
  // It takes ては + いけない for はい, and なん + です for なんで.
  for (const { index } of text.matchAll(/はいけ/g)) ends.add(index + 1).delete(index + 2);
  for (const { index } of text.matchAll(/なんで(?=す|した|しょう)/g)) ends.add(index + 2).delete(index + 3);
  return [...ends].sort((a, b) => a - b);
}

/**
 * The words that a text starts with, best first: { word, length, inflected }. `data` is the file of its first
 * character: [{ word: row }, { other spelling: [[word, class, level], ...] }]. `ends` lists where a word may end, or is
 * undefined for anywhere.
 */
function wordsAtStart(text, [rows, others], ends) {
  const found = new Map();
  const add = (word, level, length, bonus, form) => {
    // The longest first, then the most common. A word written in kana is rather the one that is always written so.
    const rank = [-length, -(Number(level || 0) + bonus)];
    const old = found.get(word);
    if (!old || rank[0] < old.rank[0] || (rank[0] === old.rank[0] && rank[1] < old.rank[1])) found.set(word, { word, length, inflected: form, rank });
  };
  const each = (key, type, length) => {
    const row = own(rows, key);
    if (row && (!type || row[6].includes(type))) add(key, row[1], length, type ? 4.5 : 6.5, Boolean(type)); // 悩み is rather the noun than a form of 悩む
    // Kana that the browser sees as several words, such as して + い, are not 指定.
    if (!type && ends && length !== ends[0] && length !== text.length && /^[ぁ-ゖ]+$/.test(key)) return;
    for (const [word, cls, level] of own(others, key) ?? []) if (!type || cls.includes(type)) add(word, level, length, 0, Boolean(type));
  };
  for (let n = Math.min(text.length, LONGEST); n > 0; n--) if (!ends || ends.includes(n)) each(text.slice(0, n), '', n);
  // A particle is not the start of a verb: に + なった is not 担った.
  for (const [base, type, length] of PARTICLE.test(text.slice(0, ends?.[0] ?? 1)) ? [] : inflected(text)) {
    if (!type) add(base, '5', length, 4.5, true);
    else if (base === 'する') add('する', '5', length, 4.5, true);
    else if (base === 'くる') add('来る', '5', length, 1, true);
    else each(base, type, length);
  }
  const sorted = [...found.values()].sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1]);
  return sorted.filter((e) => e.length === sorted[0].length);
}

/** The same, also when the browser sees no word there. */
function japaneseWords(text, data, ends = boundaries(text)) {
  const found = wordsAtStart(text, data, ends);
  return found.length ? found : wordsAtStart(text, data);
}

const wordsAt = async (text, load) => japaneseWords(text, await load(shardOf(text)));

async function rowOf(word, load) {
  return own((await load(shardOf(word)))[0], word);
}

/**
 * Look up the word that a text starts with, in the form of the other dictionaries. `before` is what stands before
 * it, since a click on the ending of 食べました selects only that. With `exact` the text is a dictionary form already.
 */
export async function lookupJapanese(text, load, exact = false, before = '') {
  const token = text.trim().normalize('NFC');
  if (!RUN.test(token)) return null;
  let found = [];
  if (exact) found = await rowOf(token, load) ? [{ word: token, length: token.length }] : [];
  else {
    if (/^[ぁ-ゖ]/.test(token)) {
      for (let back = Math.min(before.length, 8); back > 0 && !found.length; back--) {
        const list = await wordsAt(before.slice(-back) + token, load);
        if (list[0]?.inflected && list[0].length > back) found = list;
      }
    }
    if (!found.length) found = await wordsAt(token, load);
  }
  if (!found.length) return { word: token.slice(0, boundaries(token)[0]), phonetic: '', origin: '', zh: '', lemma: '', exams: '', others: [] };
  const [{ word }, ...others] = found;
  const [phonetic, level, , meanings] = await rowOf(word, load);
  const zh = meanings.map(([pos, meaning]) => `${pos} ${meaning}`).join('\n');
  return { word, phonetic, origin: '', zh, lemma: '', exams: level, others: others.map((e) => e.word) };
}

/** The common patterns of a word, such as ～に慣れる. */
export async function japaneseUsage({ word }, load) {
  return ((await rowOf(word, load))?.[4] ?? []).map(([pattern, meaning]) => ({ pattern, meaning }));
}

export async function japaneseExamples(word, load) {
  return ((await rowOf(word, load))?.[5] ?? []).map(([en, zh, id]) => ({ en, zh, source: `https://tatoeba.org/sentences/show/${id}` }));
}

/** Split a sentence into { text, words } parts, where `words` are the dictionary forms that a part may have, best first. */
export function splitJapanese(sentence, dataOf) {
  const parts = [];
  const ends = boundaries(sentence);
  for (let i = 0; i < sentence.length;) {
    let stop = i;
    while (stop < sentence.length && stop < i + LONGEST && JAPANESE.test(sentence[stop])) stop += 1;
    const text = sentence.slice(i, stop);
    const list = text ? japaneseWords(text, dataOf(shardOf(text)), ends.filter((e) => e > i).map((e) => e - i)) : [];
    const length = list[0]?.length ?? ends.find((e) => e > i) - i;
    parts.push({ text: sentence.slice(i, i + length), words: list.map((e) => e.word) });
    i += length;
  }
  return parts;
}

export async function japaneseParts(sentence, load) {
  const names = [...new Set([...sentence].filter((c) => JAPANESE.test(c)).map(shardOf))];
  const files = new Map(await Promise.all(names.map(async (name) => [name, await load(name)])));
  return splitJapanese(sentence, (name) => files.get(name));
}
