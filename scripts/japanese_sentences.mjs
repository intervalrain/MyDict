// The second step of build_japanese.py: adds patterns and examples to the files, from the sentences on the standard input.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { shardOf, splitJapanese } from '../extension/lib/japanese.js';

const folder = process.argv[2];
const shards = [];
for (const file of readdirSync(folder)) shards[parseInt(file, 10)] = JSON.parse(readFileSync(`${folder}/${file}`, 'utf8'));
const rowOf = (word) => shards[shardOf(word)][0][word];

/** The words of a sentence, each as the best guess. One that is written in kana against its habit may be another: わく is 沸く or 枠. */
const tokens = (sentence) => splitJapanese(sentence, (name) => shards[name])
  .map(({ text, words: [word, second] }) => ({ text, word, sure: !second, clear: word?.[0] === text[0] }));

const PARTICLES = ['を', 'に', 'と', 'が', 'へ', 'から'];
const MEANING = { を: '動作的對象', に: '對象、目的地或結果', と: '對象，或說、想的內容', が: '主語', へ: '方向', から: '來源、起點' };
// They tell when, not what the verb goes with. The others say nothing about it.
const TIME = /[時日月年朝夜晩前後間度週]$|^(?:今|昔|とき|ころ|最初|最後|すぐ|一緒|本当|ため|よう|ほど|まで|はず)/;
const PLAIN = new Set(['私', '彼', '彼女', '僕', '君', 'あなた', 'これ', 'それ', 'あれ', 'どれ', 'こと', 'もの', 'の', '人', '何', '誰', 'どこ', 'ここ', 'そこ', 'みんな', '自分', '方', 'ところ', '物', '事', 'やつ', '俺', '我々', '他', 'さん']);

const verbs = new Map(); // verb -> { count, particles: { に: { count, nouns: Map } } }
const examples = new Map();
const seenIn = new Map(); // word -> number of sentences
for (const [id, sentence, zh] of JSON.parse(readFileSync(0, 'utf8'))) {
  if (sentence.length > 60) continue;
  const list = tokens(sentence);
  const hard = list.filter(({ word }) => word && !/[345]/.test(rowOf(word)?.[1])).length;
  list.forEach(({ word, sure, clear }, i) => {
    if (!clear) return;
    seenIn.set(word, (seenIn.get(word) ?? 0) + 1);
    if (zh && sentence.length >= 7 && sentence.length <= 32 && zh.length <= 32 && rowOf(word)) {
      if (!examples.has(word)) examples.set(word, []);
      examples.get(word).push([(sure ? 0 : 20) + 4 * hard + Math.abs(sentence.length - 14), sentence, zh, id]);
    }
    const cls = rowOf(word)?.[6] ?? '';
    const suru = cls.includes('v') && list[i + 1]?.word === 'する';
    if (!suru && !/[15sk]/.test(cls)) return;
    if (word === 'する' && list[i - 1] && rowOf(list[i - 1].word ?? 'する')?.[6].includes('v')) return;
    if (!verbs.has(word)) verbs.set(word, { count: 0, particles: {} });
    const verb = verbs.get(word);
    verb.count += 1;
    const particle = list[i - 1]?.text;
    const noun = list[i - 2];
    if (!PARTICLES.includes(particle) || !noun) return;
    if (particle === 'に' && (!noun.word || TIME.test(noun.word) || rowOf(noun.word)?.[3][0][0] !== '名')) return;
    const own = verb.particles[particle] ??= { count: 0, nouns: new Map() };
    own.count += 1;
    if (noun.word && /[ァ-ヺ㐀-鿿]/.test(noun.text) && rowOf(noun.word)?.[3][0][0] === '名' && !PLAIN.has(noun.word) && !PLAIN.has(noun.text) && !(TIME.test(noun.word) && particle === 'に')) own.nouns.set(noun.text, (own.nouns.get(noun.text) ?? 0) + 1);
  });
}

let patterns = 0;
for (const [word, { count, particles }] of verbs) {
  const row = rowOf(word);
  const name = row[6].includes('v') && !/る$|う$/.test(word) ? `${word}する` : word;
  row[4] = Object.entries(particles).filter(([, p]) => p.count >= 5 && p.count / count >= 0.12)
    // が before a verb with を comes from its passive or potential form: 試合が行われる.
    .filter(([particle], _, all) => particle !== 'が' || !all.some(([other]) => other === 'を'))
    .sort((a, b) => b[1].count - a[1].count).slice(0, 2)
    .map(([particle, { nouns }]) => {
      const common = [...nouns].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([noun]) => noun);
      return [`～${particle}${name}`, common.length ? `常接：${common.join('、')}` : MEANING[particle]];
    });
  patterns += row[4].length > 0;
}
for (const [word, list] of examples) {
  const seen = new Set();
  rowOf(word)[5] = list.sort((a, b) => a[0] - b[0]).filter(([, , zh]) => !seen.has(zh) && seen.add(zh)).slice(0, 2).map(([, ...rest]) => rest);
}
// Of words that sound the same, the common one comes first: 雨 before 飴.
for (const [, others] of shards) for (const list of Object.values(others)) list.sort((a, b) => (seenIn.get(b[0]) ?? 0) - (seenIn.get(a[0]) ?? 0));
shards.forEach((shard, i) => writeFileSync(`${folder}/${i}.json`, JSON.stringify(shard)));
console.log(verbs.size, 'verbs,', patterns, 'with patterns;', examples.size, 'words with examples');
