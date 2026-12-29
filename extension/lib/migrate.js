/** Turn a word saved by v0.1.0, which had English only, into an entry of the English library. */
export const toEntry = (record) => ({ ...record, lang: 'en' });

/** Replace the exam tags of saved words with those of the current dictionary. `lookup(word)` returns its entry. */
export async function retag(records, lookup) {
  const changed = [];
  for (const record of records) {
    const { exams } = await lookup(record.word);
    if (exams !== record.exams) changed.push({ word: record.word, lang: record.lang, exams });
  }
  return changed;
}
