/** The content of a backup file: making, checking and merging it. */

import { limitOf } from './schedule.js';
import { TRIGGERS } from './trigger.js';

const FORMAT = 1;
export const FILE_NAME = 'vocabmon-backup.json';

export const BACKED_UP = ['exam', 'look', 'limit', 'trigger', 'offSites', 'grammar'];

export const makeBackup = (entries, settings, now) =>
  JSON.stringify({ app: 'vocabmon', format: FORMAT, savedAt: now, settings, entries });

const isText = (x) => typeof x === 'string';
const isTime = (x) => Number.isFinite(x) && x >= 0;
const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isList = (x, check) => Array.isArray(x) && x.every(check);

const isContext = (c) => isObject(c) && isText(c.sentence) && isText(c.url ?? '') && isText(c.title ?? '') && isTime(c.at ?? 0);
const isReview = (r) => isObject(r) && Number.isInteger(r.step) && r.step >= 0 && /^(\d{4}-\d\d-\d\d)?$/.test(r.due)
  && isList(r.answers, (a) => isObject(a) && isTime(a.at) && typeof a.remembered === 'boolean');
const isProgress = (p) => isObject(p) && Object.values(p).every((r) => isObject(r) && ['learning', 'known'].includes(r.status)
  && isReview(r.review) && r.review.answers.length > 0);
const isEntry = (e) => isObject(e) && e.lang === 'en' && isText(e.word) && /^[a-z][a-z' -]{0,59}$/i.test(e.word)
  && [e.zh, e.phonetic, e.lemma, e.exams].every(isText) && ['learning', 'known'].includes(e.status) && isTime(e.savedAt)
  && isList(e.contexts, isContext) && (e.review === undefined || isReview(e.review));

const isExample = (x) => isObject(x) && isText(x.en) && isText(x.zh) && isText(x.source);
const isMeaning = (m) => isObject(m) && isText(m.pos) && isList(m.synonyms, isText)
  && isList(m.definitions, (d) => isObject(d) && isText(d.text) && isText(d.example));
const isEnglish = (e) => isObject(e) && [e.phonetic, e.audio, e.source].every(isText) && isList(e.meanings, isMeaning);
const isOnline = (o) => isObject(o) && isList(o.examples, isExample) && (o.english === null || isEnglish(o.english));

/** Read a backup file. Throws an error whose message tells the user why the file is refused. */
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('這不是備份檔，或檔案已損壞。');
  }
  if (data?.app !== 'vocabmon' || !Number.isInteger(data.format)) throw new Error('這不是 VocabMon 的備份檔。');
  if (data.format > FORMAT) throw new Error('這個備份檔來自較新的版本，請先更新 VocabMon。');
  if (!isList(data.entries, isEntry) || !isTime(data.savedAt)) throw new Error('備份檔的內容不完整，沒有還原任何單字。');
  const settings = isObject(data.settings) ? data.settings : {};
  return {
    savedAt: data.savedAt,
    settings: {
      exam: ['', 'b', 't', 'i'].includes(settings.exam) ? settings.exam : undefined,
      look: isObject(settings.look) ? settings.look : undefined,
      limit: Number.isInteger(settings.limit) ? limitOf(settings.limit) : undefined,
      trigger: TRIGGERS.some((t) => t.id === settings.trigger) ? settings.trigger : undefined,
      offSites: isList(settings.offSites, isText) ? settings.offSites : undefined,
      grammar: isProgress(settings.grammar) ? settings.grammar : undefined,
    },
    // Web answers can be fetched again, so a damaged one is no reason to refuse the file.
    entries: data.entries.map((e) => ({ ...e, online: isOnline(e.online) ? e.online : null })),
  };
}

const unique = (list, key) => [...new Map(list.map((x) => [key(x), x])).values()];
const lastAnswer = (e) => Math.max(0, ...(e.review?.answers ?? []).map((a) => a.at));

/** One word from two places: all sentences and answers, with the schedule of the one reviewed last. */
export function mergeEntry(mine, theirs) {
  if (!mine) return theirs;
  const latest = lastAnswer(theirs) > lastAnswer(mine) ? theirs : mine;
  const merged = {
    ...mine,
    status: latest.status,
    savedAt: Math.min(mine.savedAt, theirs.savedAt),
    contexts: unique([...theirs.contexts, ...mine.contexts], (c) => c.sentence).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    online: mine.online ?? theirs.online,
  };
  if (latest.review) {
    const answers = [...(theirs.review?.answers ?? []), ...(mine.review?.answers ?? [])];
    merged.review = { ...latest.review, answers: unique(answers, (a) => a.at).sort((a, b) => a.at - b.at) };
  }
  return merged;
}

/** Grammar answers from two places: of each question, the record answered last. */
export function mergeGrammar(mine = {}, theirs = {}) {
  const merged = { ...theirs, ...mine };
  for (const [id, record] of Object.entries(theirs)) if (lastAnswer(record) > lastAnswer(merged[id])) merged[id] = record;
  return merged;
}
