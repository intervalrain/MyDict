import { languageOf } from './languages.js';

export const examsOf = (lang) => languageOf(lang).exams;

/** The exam tags of a word, with the one of the current mode first. `mode` is a code, or '' for none. */
export function examTags(exams, mode = '', lang = 'en') {
  return examsOf(lang).filter((e) => exams.includes(e.code))
    .map((e) => ({ label: e.label, current: e.code === mode }))
    .sort((a, b) => b.current - a.current);
}
