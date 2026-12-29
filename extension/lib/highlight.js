/** Split a sentence into { text, hit } parts, where `hit` marks the word or an inflected form of it. */
export async function highlight(sentence, word, lookup) {
  const target = word.toLowerCase();
  const parts = [];
  for (const text of sentence.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/).filter(Boolean)) {
    let hit = text.toLowerCase() === target;
    if (!hit && /^[A-Za-z]/.test(text)) {
      const entry = await lookup(text);
      hit = [entry?.word, entry?.lemma].some((w) => w?.toLowerCase() === target);
    }
    parts.push({ text, hit });
  }
  return parts;
}
