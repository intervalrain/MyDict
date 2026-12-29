# Chrome Web Store listing

Copy these answers into the [developer dashboard](https://chrome.google.com/webstore/devconsole). Upload `vocabmon-<version>.zip` from the latest release. Choose the visibility **Unlisted** first (#9).

## Store listing

**Language**: Chinese (Traditional) · **Category**: Education

**Description**:

```
看到不懂的英文、韓文或日文單字，雙擊就查；想學的字自己存，每天複習幾分鐘。

VocabMon 單字盟陪你把網頁上遇到的單字，變成真正記得的單字。適合準備多益、托福、雅思，或正在學韓文、日文的學生與上班族。

【查】
• 在任何網頁雙擊英文單字，立刻看到繁體中文詞意、音標、發音、英文解釋與例句
• 多益、托福、雅思單字會有標記，可以選擇自己要準備的考試
• 列出單字的常用文法，例如 tend to 原V、avoid V-ing
• 列出詞形變化與詞性家族（comply、compliance、compliant），對準多益 Part 5
• 韓文單字帶著助詞或語尾也查得到，並顯示漢字、程度、句型與例句
• 日文單字變化過也查得到，並顯示讀音、JLPT 程度、常用搭配與例句
• 考試單字的中英文解釋都內建，網路不穩也查得到

【存】
• 按下書籤圖示才會記錄，不會偷偷記下你看過的字
• 連同當時看到的句子一起保存，記得是在哪裡遇到的

【記】
• Flashcard 複習：記得的字隔 1、3、7、14、30 天再考，忘了的字當次再考一次
• 每日一句：點句子裡的字，就能查詢並存進字庫
• 選擇題練習：優先用你存下的句子出題，答錯的字明天再複習
• 總覽與統計：連續天數、記得率、最常忘記的字，以及各考試的進度
• 每天張數可以自己調整，圖示會顯示今天還剩幾張

【選一個喜歡的風格】
• 十種風格：上班用的簡潔圖示，或讓水獺、貓咪、台灣黑熊、海盜船長陪你複習
• 支援淺色與深色

【你的資料在你手上】
• 不需要帳號，沒有廣告，沒有追蹤
• 字庫存在你的瀏覽器裡，可以自動備份到自己選的資料夾，也能匯出 CSV 給 Anki
• 原始碼公開：https://github.com/intervalrain/VocabMon

單字標記來自公開的字表，並非官方字表；韓文程度來自韓國國立國語院的《韓國語基礎辭典》，日文程度來自 Jonathan Waller 整理的 JLPT 字表。TOEIC 與 TOEFL 是 ETS 的註冊商標，IELTS 是其所有者的商標。本擴充功能與上述單位無關，也未經其認可。
```

**Pictures**: small promo tile `tile.png`, store icon `extension/icons/128.png`, and these screenshots in this order:

1. `screenshot-1.png`: look up a word
2. `screenshot-2.png`: the library
3. `screenshot-3.png`: review
4. `screenshot-4.png`: the styles
5. `screenshot-5.png`: Korean and Japanese

**Homepage**: https://vocabmon-tw.vercel.app · **Support**: https://github.com/intervalrain/VocabMon/issues

## Privacy

**Single purpose**:

```
Look up English, Korean and Japanese words on web pages, save the ones the user chooses, and review them as flashcards.
```

**Why each permission is needed**:

| Permission | Reason |
| --- | --- |
| `alarms` | Updates the number of cards left today on the icon when a new day starts. |
| `offscreen` | Plays the recorded pronunciation of a word, because pages can block audio from other addresses. |
| `tts` | Speaks a word that has no recording. |
| `unlimitedStorage` | Keeps the user's word library, which grows over the years, from being removed when the disk is nearly full. |
| `https://api.dictionaryapi.dev/*` | Gets the English definition of a looked-up word that is not bundled. |
| `https://api.tatoeba.org/*` | Gets example sentences for a looked-up word. |
| Content script on `http://*/*` and `https://*/*` | The user can double-click an English, Korean or Japanese word on any page to look it up. The script waits for a double-click and reads only the selected word and its sentence. The sentence is stored only when the user presses the save icon, and never leaves the computer. It can be turned off for each site. |

**Remote code**: No. All code is in the package.

**Data usage**: tick **Website content**, because a looked-up English word is sent to the dictionary services. Tick nothing else: the library, page addresses and review history stay in the browser. Then confirm all three statements: data is not sold, not used for anything but the single purpose, and not used for credit decisions.

**Privacy policy**: https://github.com/intervalrain/VocabMon/blob/main/PRIVACY.md
