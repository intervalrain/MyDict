import { examsOf } from './exams.js';

const cell = (value) => {
  // Page text is untrusted: stop spreadsheets from running it as a formula.
  const text = String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&");
  return `"${text.replace(/"/g, '""')}"`;
};

export function toCsv(records) {
  const header = ['word', 'phonetic', 'chinese', 'english', 'sentence', 'example', 'exam', 'status', 'url'];
  const rows = records.map((r) => {
    const example = r.online?.examples?.[0];
    return [
      r.word,
      r.online?.english?.phonetic || r.phonetic,
      r.zh,
      r.online?.english?.meanings.map((m) => `${m.pos}: ${m.definitions[0]?.text ?? ''}`).join('\n'),
      r.contexts[0]?.sentence,
      example ? [example.en, example.zh].filter(Boolean).join('\n') : '',
      examsOf(r.lang).filter((e) => r.exams.includes(e.code)).map((e) => e.name).join(' '),
      r.status,
      r.contexts[0]?.url,
    ];
  });
  return '\ufeff' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
