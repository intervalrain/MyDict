/** The forms and the family of a word, for questions about grammar. */

const KINDS = { p: '過去式', d: '過去分詞', i: '現在分詞', s: '複數', r: '比較級', t: '最高級' };
const POS = { n: '名詞', v: '動詞', a: '形容詞', r: '副詞' };

/** `load(letter)` returns that letter's JSON. The result belongs to `word`: the base form when an inflected one was looked up. */
export async function wordForms({ word, lemma }, load) {
  const read = async (text) => {
    const key = text?.toLowerCase() ?? '';
    if (!/^[a-z]+$/.test(key)) return null;
    const shard = await load(key[0]);
    return Object.hasOwn(shard, key) ? { word: key, row: shard[key] } : null;
  };
  const [own, base] = await Promise.all([read(word), read(lemma)]);
  const isForm = base?.row[0].some(([, form]) => form === word.toLowerCase());
  const found = isForm ? base : own ?? base;
  if (!found) return null;

  const forms = [];
  for (const [kind, form, irregular] of found.row[0]) {
    const last = forms.at(-1);
    // The past and the past participle are often the same.
    if (kind === 'd' && last?.form === form) last.label += '／過去分詞';
    else forms.push({ label: KINDS[kind], form, irregular: Boolean(irregular) });
  }
  return { word: found.word, forms, family: found.row[1].map(([text, pos]) => ({ word: text, pos: POS[pos] })) };
}
