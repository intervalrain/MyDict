/** Finds the dictionary form of a Korean word as it stands in a text: 학교에서 -> 학교, 도와요 -> 돕다. */

const FIRST = 0xac00;
const parts = (c) => {
  const n = c.charCodeAt(0) - FIRST;
  return n >= 0 && n < 11172 ? [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28] : null;
};
const FINAL = { ㄴ: 4, ㄹ: 8, ㅁ: 16, ㅂ: 17, ㅆ: 20 };

/** The file that holds a word: the number of its first consonant. */
export const shardOf = (word) => parts(word[0])?.[0];

// Particles after nouns, also several in a row, and the forms of 이다, "to be".
const PARTICLE = '께서|에게서|에게|에서|에다|에|한테서|한테|께|으로서|로서|으로써|로써|으로부터|로부터|으로|로|까지|부터|마저|조차|밖에|처럼|만큼|보다|마다|대로|이나마|나마|이나|나|이든지|든지|이든|든|이라도|라도|이랑|랑|하고|커녕|뿐|만|도|은|는|이|가|을|를|과|와|의|요|야|아|여';
const TO_BE = '이다|이고|이며|이면|이지만?|이니까?|이라[가-힣]*|이란|이었[가-힣]*|였[가-힣]*|이에요|예요|이네요?|이죠|이세요|이시[가-힣]*|이[군구][가-힣]*|입니[다까]|인데[가-힣]*|인지|인가[가-힣]*|인|일[까지]?|임|이던|이거나|이자|이므로|이오[가-힣]*|라고|라는|라서|라면|라|란|다';
const AFTER_NOUN = new RegExp(`^(?:들|님)?(?:${PARTICLE}){0,3}(?:${TO_BE})?요?$`);

// The first syllable of what may follow each kind of base.
const AFTER_STEM = /^(?:[고곤지게기는던자네거겠습듯도더군구다든나냐느니죠질진길긴건잖소오어었아았]|$)/; // 먹|고, 되|었다
const AFTER_B = /^(?:[면니며려러시세셔셨십신실심므나는오]|$)/; // 도우|면, 사|는 from 살다
const AFTER_A = /^(?:$|[요서도야라지져졌진질보봐봤볼본봅주줘줬준줄줍버놓놔놨두둬뒀있내냈낸가갔갈간왔와올온오하했한할합먹대댔댄치]|[다달])/; // 도와|서
// A base that is short for two vowels: 가리켜 = 가리키 + 어, 봐 = 보 + 아, 줘 = 주 + 어, 돼 = 되 + 어.
const LONG = { 6: 20, 9: 8, 14: 13, 10: 11 };
const AFTER_N = /^(?:$|[다데지가걸])/; // 도운|데
const AFTER_L = /^(?:$|[게까수지거래걸텐때만])/; // 도울|게
const AFTER_M = /^(?:$|[은을이도에])/;
const AFTER_P = /^(?:니|시)/;

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The candidates for a token, best first. `load(name)` returns a file of the dictionary. */
export async function koreanEntries(token, load) {
  const bases = await load('bases');
  const files = new Map();
  const shard = async (word) => {
    const name = shardOf(word);
    if (!files.has(name)) files.set(name, await load(name));
    return files.get(name);
  };
  const row = async (word) => {
    const data = await shard(word);
    return Object.hasOwn(data, word) ? data[word] : null;
  };
  const isVerb = (r) => r?.[3].some(([pos]) => pos === '動' || pos === '形');
  const found = new Map();
  const add = async (word, length, kind) => {
    const r = await row(word);
    if (!r) return;
    const noun = !isVerb(r) || r[3].some(([pos]) => pos !== '動' && pos !== '形');
    if (kind === 'verb' || kind === 'joined' ? !isVerb(r) : kind === 'noun' ? !noun : false) return;
    // The longest match first, then the most common word. "나는" is rather "I" than "to fly".
    const pronoun = r[3][0][0] === '代';
    const rank = [-length, Number(r[1] || 4), kind === 'whole' || pronoun ? 0 : ['verb', 'noun', 'joined'].indexOf(kind) + 1];
    const old = found.get(word);
    if (!old || compare(rank, old.rank) < 0) found.set(word, { word, row: r, rank });
  };

  await add(token, token.length, 'whole');
  for (let i = token.length; i > 0; i--) {
    const head = token.slice(0, i);
    const rest = token.slice(i);
    if (rest && AFTER_NOUN.test(rest)) await add(head, i, 'noun');

    // The verbs whose base before 아/어 or before (으)니 is `base`.
    const withA = async (base) => {
      const list = [...(bases[`A${base}`] ?? [])];
      if (/(?:해|하여)$/.test(base)) list.push(`${base.replace(/(?:해|하여)$/, '하')}다`);
      const last = parts(base.at(-1));
      // Regular ones, such as 가 and 서, are their own base.
      if (last && !last[2] && [0, 4, 1, 5, 6].includes(last[1])) list.push(`${base}다`);
      if (last && !last[2] && LONG[last[1]] !== undefined) {
        list.push(`${base.slice(0, -1)}${String.fromCharCode(FIRST + last[0] * 588 + LONG[last[1]] * 28)}다`);
      }
      return list;
    };
    const withB = async (base) => {
      const last = parts(base.at(-1));
      return [...(bases[`B${base}`] ?? []), ...(last && (!last[2] || last[2] === FINAL.ㄹ) ? [`${base}다`] : [])];
    };

    if (rest && AFTER_STEM.test(rest)) await add(`${head}다`, i, 'verb');
    if (rest && AFTER_B.test(rest)) for (const w of await withB(head)) await add(w, i, 'verb');
    if (AFTER_A.test(rest)) for (const w of await withA(head)) await add(w, i, 'verb');

    const last = parts(head.at(-1));
    if (!last?.[2]) continue;
    const open = head.slice(0, -1) + String.fromCharCode(head.charCodeAt(i - 1) - last[2]);
    if (last[2] === FINAL.ㅆ) for (const w of await withA(open)) await add(w, i, 'verb');
    const allowed = { [FINAL.ㄴ]: AFTER_N, [FINAL.ㄹ]: AFTER_L, [FINAL.ㅁ]: AFTER_M, [FINAL.ㅂ]: AFTER_P }[last[2]];
    // 은 and 을 are more often particles: 집은 is rather "the house" than "picked up".
    const joined = head.at(-1) === '은' || head.at(-1) === '을';
    if (allowed?.test(rest)) for (const w of await withB(open)) await add(w, joined ? i - 1 : i, joined ? 'joined' : 'verb');
  }
  const sorted = [...found.values()].sort((a, b) => compare(a.rank, b.rank));
  // A shorter match only explains a part of the token, such as 도 in 도와요.
  return sorted.filter((e) => e.rank[0] === sorted[0].rank[0]);
}

const SOURCE = 'https://krdict.korean.go.kr/';

async function rowOf(word, load) {
  const name = shardOf(word);
  const data = name === undefined ? {} : await load(name);
  return Object.hasOwn(data, word) ? data[word] : null;
}

/** Look a token up, in the form of the other dictionaries. With `exact` it is a dictionary form already. */
export async function lookupKorean(text, load, exact = false) {
  const token = text.trim().normalize('NFC');
  if (!/^[가-힣]{1,40}$/.test(token)) return null;
  const own = exact && await rowOf(token, load);
  const found = own ? [{ word: token, row: own }] : exact ? [] : await koreanEntries(token, load);
  if (!found.length) return { word: token, phonetic: '', origin: '', zh: '', lemma: '', exams: '', others: [] };
  const [{ word, row: [phonetic, level, origin, meanings] }, ...others] = found;
  const zh = meanings.map(([pos, text]) => `${pos} ${text}`).join('\n');
  return { word, phonetic, origin, zh, lemma: '', exams: level, others: others.map((e) => e.word) };
}

/** The sentence patterns of a verb or an adjective. */
export async function koreanUsage({ word }, load) {
  return ((await rowOf(word, load))?.[4] ?? []).map(([pattern, meaning]) => ({ pattern, meaning }));
}

export async function koreanExamples(word, load) {
  return ((await rowOf(word, load))?.[5] ?? []).map((en) => ({ en, zh: '', source: SOURCE }));
}
