/** The questions of the practice page, apart from how they are shown. */

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// "vi. 商議, 談判" and "動 商議，談判" have the same terms.
const terms = (zh) => zh.split(/[\n,，;；、\s]+/).filter((t) => /\p{Script=Han}{2}/u.test(t));

// The part of speech that a meaning starts with: "vt." and "vi." are both verbs, and 動 is one in the other languages.
const classOf = (zh) => (zh.match(/^(?:([a-z])[a-z]*\.|(\S+) )/) ?? []).slice(1).find(Boolean);

/** Up to four words to choose from. No wrong one shares a meaning with the right one. Those of the same part of speech come first. */
export function choicesFor(entry, others, fillers, random) {
  const mine = new Set(terms(entry.zh));
  const words = new Set([entry.word]);
  const all = [...shuffle(others, random), ...shuffle(fillers, random)];
  const same = (other) => classOf(other.zh) === classOf(entry.zh);
  for (const other of [...all.filter(same), ...all.filter((o) => !same(o))]) {
    if (words.size === 4) break;
    if (!terms(other.zh).some((t) => mine.has(t)) && (other.lemma || other.word) !== (entry.lemma || entry.word)) words.add(other.word);
  }
  return shuffle([...words], random);
}

/** The first example that has the word, as { parts, zh, source }, or null. `marks(sentence)` splits it into { text, hit } parts. */
export async function clozeOf(examples, marks) {
  for (const { en, zh, source } of examples) {
    const parts = await marks(en);
    if (parts.some((p) => p.hit) && parts.some((p) => !p.hit && /[\p{L}]/u.test(p.text))) return { parts, zh, source };
  }
  return null;
}
