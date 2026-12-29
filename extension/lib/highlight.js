/** Split a sentence into { text, hit } parts, where `hit` marks the word or an inflected form of it. */
export async function highlight(sentence, word, lookup) {
  const target = word.toLowerCase();
  const parts = [];
  for (const text of sentence.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*|[가-힣]+)/).filter(Boolean)) {
    let hit = text.toLowerCase() === target;
    if (!hit && /^[A-Za-z가-힣]/.test(text)) {
      const entry = await lookup(text);
      hit = [entry?.word, entry?.lemma, ...(entry?.others ?? [])].some((w) => w?.toLowerCase() === target);
    }
    parts.push({ text, hit });
  }
  return parts;
}
