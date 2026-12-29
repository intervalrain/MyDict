// `code` is the letter used in the dictionary files.
export const EXAMS = [
  { code: 'b', name: 'TOEIC', label: '多益' },
  { code: 't', name: 'TOEFL', label: '托福' },
  { code: 'i', name: 'IELTS', label: '雅思' },
];

/** The exam tags of a word, with the one of the current mode first. `mode` is a code, or '' for none. */
export function examTags(exams, mode = '') {
  return EXAMS.filter((e) => exams.includes(e.code))
    .map((e) => ({ label: e.label, current: e.code === mode }))
    .sort((a, b) => b.current - a.current);
}
