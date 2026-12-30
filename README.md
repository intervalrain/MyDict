# VocabMon

English | [繁體中文](README.zh-TW.md)

[![Test](https://github.com/intervalrain/VocabMon/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/intervalrain/VocabMon/actions/workflows/test.yml)
[![Latest release](https://img.shields.io/github/v/release/intervalrain/VocabMon)](https://github.com/intervalrain/VocabMon/releases/latest)
[![License](https://img.shields.io/github/license/intervalrain/VocabMon)](LICENSE)

A Chrome and Edge extension for Chinese speakers who learn English, Korean or Japanese: double-click a word on any page to see what it means, and save the ones you want to learn. TOEIC, TOEFL and IELTS words are marked, and Korean and Japanese words have their level.

![The card of a word](docs/card.png)

Saved words go to your own library, with the sentence you found them in:

![The word library](docs/library.png)

The library opens with what is due today and how your learning goes:

![Overview](docs/overview.png)

Review them as flashcards, a few minutes a day:

![A flashcard](docs/review.png)

Choose a style that you like: plain icons for the office, or a character that keeps you company:

![Nine of the ten styles of the library](docs/styles.png)

## Features

- **Card**: Traditional Chinese meaning, phonetics, pronunciation, English definitions and example sentences. For an inflected form such as `invoices`, one button opens the base form. If it gets in your way, let it open only with Alt (Option on a Mac), or turn it off for a site.
- **Grammar patterns**: `tend` shows "tend to" with the base verb, and `avoid` shows "avoid" with the -ing form. There are patterns with their meaning in Chinese for more than 900 words that exams like to ask, also in the library and on the back of the flashcards.
- **Forms and families**: for Part 5 of TOEIC, the card and the library show the forms of a word, such as chose and chosen, with irregular ones in bold, and its family: comply, compliance, compliant. Choose one to look it up.
- **Korean**: double-click a word on a Korean page, also with its particles and endings: 도와요 opens 돕다. The card shows the meaning, the pronunciation, the Chinese characters behind the word, the level, sentence patterns and examples. Each language has its own library and reviews.
- **Japanese**: double-click any part of a word on a Japanese page: 食べました opens 食べる. The card shows the reading, the meaning, the JLPT level, common patterns such as ～に慣れる, and examples with a translation. Furigana is left out.
- **Overview and statistics**: the streak, the share you remember, the last 16 weeks, the coming week and the words you forget most, plus charts for 7, 30 or 90 days and the progress for each exam.
- **Multiple choice**: choose up to 20 words and find each one in the sentence you saved it with, or in an example sentence. It works offline, and the words you get wrong are due again tomorrow.
- **Sentence of the day**: the library opens with one sentence a day and its translation. Choose any word in it to see its meaning and to save it.
- **You choose what to save**: nothing is recorded until you press the bookmark icon. The sentence and the page address are saved with the word.
- **Exam mode**: choose TOEIC, TOEFL or IELTS, and the tag of that exam comes first and stands out. Your other words always stay in the library, which can be filtered by exam.
- **Flashcards**: a new word is asked on the next day. Each time you remember it, it returns later: after 1, 3, 7, 14 and 30 days. A forgotten word is asked again in the same review and on the next day. At most 30 words a day, or as many as you set, and the extension's icon shows how many are left. Everything works with the keyboard.
- **Library**: click the extension's icon. It shows how many words to review today and when each word returns. Search, sort, mark as learned, and delete with undo.
- **Settings**: change the exam, choose one of ten styles (Simple, a plain Office one, Animals, Cyberpunk, K-pop, Age of Sail, two Hand-drawn and two Taiwanese ones) and light or dark, and export to CSV, which Anki can import.
- **Backup**: choose a folder in the settings, and a backup file there is updated whenever you save or review. Restoring adds and combines words, and never deletes one.

The interface is in Traditional Chinese.

## Install

1. Download the zip from [Releases](https://github.com/intervalrain/VocabMon/releases) and extract it to a folder you will keep (or clone this repository).
2. Open `chrome://extensions` (`edge://extensions` in Edge) and turn on "Developer mode".
3. Choose "Load unpacked" and select that folder (in a clone, its `extension` folder).
4. Reload the pages you have open, then double-click an English word.

There is nothing to build. **Removing the extension deletes your library**, so choose a backup folder first.

## Privacy

Your library stays in your browser. A double-click on an English word sends that word, and nothing else from the page, to Tatoeba and, unless it is an exam word, to the Free Dictionary API. Korean and Japanese words are looked up on your computer. Details: [PRIVACY.md](PRIVACY.md)

## Architecture

Manifest V3, without a build step or dependencies.

```
extension/content.js          double-click, find the sentence, show the card
extension/background.js       lookups, cache, saving, pronunciation
extension/library.html        the word library page
extension/review.js           the flashcards
extension/daily.js            the sentence of the day
extension/dashboard.js        the overview and the statistics
extension/quiz.js             the multiple-choice questions
site/                         the official website: static, without any script
extension/offscreen.js        plays audio, because pages may block it
extension/lib/dictionary.js   bundled dictionary and web sources
extension/lib/languages.js    the languages, their exams and levels
extension/lib/lookup.js       looks a word up in the dictionary of its language
extension/lib/korean.js       finds the dictionary form of a Korean word
extension/lib/japanese.js     finds the dictionary form of a Japanese word
extension/lib/styles.js       the styles, and the colors of the card
extension/lib/look.js         applies the chosen style, light or dark
extension/lib/schedule.js     when each word is reviewed
extension/lib/practice.js     which words to ask, and what an answer changes
extension/lib/quiz.js         the choices and the gap of a question
extension/lib/stats.js        the numbers of the overview and the statistics
extension/lib/highlight.js    finds a word in its sentence
extension/lib/db.js           IndexedDB: one library per language, cached answers, settings
extension/lib/backup.js       the backup file: making, checking, merging
extension/lib/backup-file.js  writes it to the chosen folder, and restores
extension/lib/migrate.js      brings words of older versions up to date
extension/lib/exams.js        the exams and their tags
extension/lib/hant.js         turns Simplified into Traditional Chinese
extension/lib/forms.js        forms and families of words
extension/lib/usage.js        common grammar patterns of words
extension/lib/window.js       the settings window: moving and tabs
extension/lib/trigger.js      when the card may open
extension/lib/csv.js          CSV export
extension/styles/             one folder per style: colors, fonts, pictures
extension/fonts/              handwritten, monospaced fonts
extension/data/               dictionary files: a.json to z.json English, ko/ Korean, ja/ Japanese
scripts/build-site.mjs        builds the pages of the website that repeat a document
scripts/build_sentences.py    builds the sentences of the questions from Tatoeba
scripts/build_data.py         builds extension/data from ECDICT and the TOEIC list
scripts/build_fonts.py        cuts the fonts down to the characters needed
scripts/build_icons.py        renders design/*.svg to extension/icons
```

## Development

You need Node.js 24. The tests never contact the dictionary services:

```
npm test
```

To rebuild the dictionary, download `ecdict.csv` from ECDICT and the "lemmatized for teaching" file of the TOEIC Service List as `tsl.csv`, and install `opencc`:

```
python3 -I scripts/build_data.py ecdict.csv tsl.csv extension/data
```

`scripts/build_hant.py` builds the Chinese conversion table from a copy of OpenCC, and `scripts/build_english.py` the English definitions from WordNet 3.0. `scripts/build_forms.py` builds the forms and families of words from ECDICT and WordNet. `scripts/build_korean.py` builds the Korean dictionary from the JSON download of the Korean Basic Dictionary. `scripts/build_japanese.py` builds the Japanese one from JMdict, the Chinese Wiktionary, the JLPT lists and Tatoeba. `node scripts/build_daily.mjs` builds the sentences of the day from the lists in `scripts/data/`.

## Contributing

Features and progress are tracked in [issues](https://github.com/intervalrain/VocabMon/issues) and [milestones](https://github.com/intervalrain/VocabMon/milestones). All steps from picking an issue to the merge: [CONTRIBUTING.md](CONTRIBUTING.md)

## Sources and licenses

The code is under the [MIT License](LICENSE). The dictionary files in `extension/data/` are under CC BY-SA 4.0, and those in `extension/data/ko/` under CC BY-SA 2.0 KR: see [their notice](extension/data/LICENSE.txt). The fonts keep their own licenses, next to them in `extension/fonts/`.

| Content | Source | License |
| --- | --- | --- |
| Chinese meanings, phonetics, TOEFL and IELTS tags | [ECDICT](https://github.com/skywind3000/ECDICT), converted to Traditional Chinese | MIT |
| TOEIC tags | [TOEIC Service List 1.2](https://www.newgeneralservicelist.com/toeic-service-list), Browne, C. & Culligan, B. | CC BY-SA 4.0 |
| English definitions of exam words, word families | [WordNet 3.0](https://wordnet.princeton.edu), Princeton University | WordNet License |
| Other English definitions, pronunciation | [Free Dictionary API](https://dictionaryapi.dev), from Wiktionary | CC BY-SA |
| Korean dictionary, levels, patterns and examples | [Korean Basic Dictionary](https://krdict.korean.go.kr), National Institute of Korean Language, Chinese converted to Traditional | CC BY-SA 2.0 KR |
| Japanese dictionary | [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) of the Electronic Dictionary Research and Development Group, via [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | CC BY-SA 4.0 |
| Chinese meanings of Japanese words | [Chinese Wiktionary](https://zh.wiktionary.org) via [kaikki.org](https://kaikki.org/zhwiktionary/), converted to Traditional; those of N5, N4 and of missing words written for VocabMon | CC BY-SA 4.0 |
| JLPT levels | [Jonathan Waller](https://www.tanos.co.uk/jlpt/), via [yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab) | CC BY-SA 4.0 |
| Japanese examples and patterns | [Tatoeba](https://tatoeba.org) | CC BY 2.0 FR |
| Example sentences, sentence of the day | [Tatoeba](https://tatoeba.org), converted to Traditional Chinese, some translations revised | CC BY 2.0 FR |
| Conversion to Traditional Chinese | [OpenCC](https://github.com/BYVoid/OpenCC) | Apache 2.0 |
| Fonts | [LXGW WenKai Mono TC](https://github.com/lxgw/LxgwWenkaiTC), shortened | OFL 1.1 |
| Korean lettering in pictures | [Black Han Sans](https://github.com/zesstype/Black-Han-Sans), as outlines | OFL 1.1 |
| Fonts | [Comic Mono](https://github.com/dtinth/comic-mono-font), shortened | MIT |

The TOEIC list holds about 1,250 words beyond the 2,800 most basic ones, so very common words are not tagged. None of the lists is official, and the Korean levels are those of the dictionary, not of TOPIK. There has been no official JLPT word list since 2010. TOEIC and TOEFL are registered trademarks of ETS, and IELTS is a trademark of its owners. This project is not endorsed or approved by any of them.
