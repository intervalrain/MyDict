/** The languages that can be learned. Each has its own library, reviews and exams or levels. */
export const LANGUAGES = [
  {
    code: 'en', label: '英文', locale: 'en-US', word: /^[a-z][a-z' -]{0,59}$/i,
    // `code` is the letter used in the dictionary files.
    exams: [
      { code: 'b', name: 'TOEIC', label: '多益' },
      { code: 't', name: 'TOEFL', label: '托福' },
      { code: 'i', name: 'IELTS', label: '雅思' },
    ],
  },
  {
    code: 'ko', label: '韓文', locale: 'ko-KR', word: /^[가-힣]{1,40}$/,
    exams: [
      { code: '1', name: 'TOPIK 1–2 級', label: '初級' },
      { code: '2', name: 'TOPIK 3–4 級', label: '中級' },
      { code: '3', name: 'TOPIK 5–6 級', label: '高級' },
    ],
  },
  {
    code: 'ja', label: '日文', locale: 'ja-JP', word: /^[々〆ヶぁ-ゖァ-ヺー㐀-鿿Ａ-Ｚａ-ｚ０-９]{1,40}$/,
    exams: ['5', '4', '3', '2', '1'].map((code) => ({ code, name: 'JLPT', label: `N${code}` })),
  },
];

export const languageOf = (code) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

/** The code of the language that a text is written in. */
export const detect = (text) => (/[가-힣]/.test(text) ? 'ko' : /[ぁ-ゖァ-ヺ々㐀-鿿]/.test(text) ? 'ja' : 'en');

/** The key of a setting that each language has. English keeps the keys from before there were others. */
export const keyOf = (key, lang) => (lang === 'en' ? key : `${key}-${lang}`);

/** How a word sounds, and the Chinese characters or the foreign word it comes from. */
export function soundOf({ lang, phonetic, origin }) {
  if (lang === 'ja') return phonetic;
  if (lang !== 'ko') return phonetic ? `/${phonetic}/` : '';
  const from = origin && `${/\p{Script=Han}/u.test(origin) ? '漢字' : '外來語'} ${origin}`;
  return [phonetic && `[${phonetic}]`, from].filter(Boolean).join('　');
}
