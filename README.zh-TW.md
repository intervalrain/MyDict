# VocabMon 單字盟

[English](README.md) | 繁體中文

[![Test](https://github.com/intervalrain/VocabMon/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/intervalrain/VocabMon/actions/workflows/test.yml)
[![Latest release](https://img.shields.io/github/v/release/intervalrain/VocabMon)](https://github.com/intervalrain/VocabMon/releases/latest)
[![License](https://img.shields.io/github/license/intervalrain/VocabMon)](LICENSE)

給英文、韓文與日文學習者的 Chrome / Edge 擴充功能：在任何網頁雙擊單字就能查詞意，想學的字自己存起來。多益、托福與雅思單字會有標記，韓文與日文單字會標示程度。

![單字卡片](docs/card.png)

存下的字會進到你自己的字庫，並附上當時看到的原句：

![字庫](docs/library.png)

打開字庫，就知道今天要複習什麼、最近學得如何：

![總覽](docs/overview.png)

用 flashcard 複習，每天花幾分鐘：

![複習卡片](docs/review.png)

選擇喜歡的風格：上班用簡潔的圖示，或讓不同的主角陪你複習：

![十種風格中的九種](docs/styles.png)

## 功能

- **小卡片**：繁體中文詞意、音標、發音、英文解釋與例句。遇到 `invoices` 這類變化形，可以一鍵切到原形。覺得干擾時，可以改成按住 Alt（Mac 為 Option）再雙擊才打開，或在個別網站停用。
- **常用文法**：查 `tend` 就看到「tend to 原V」，查 `avoid` 就看到「avoid V-ing」。收錄900 多個常考單字的句型與中文意思，字庫與複習卡片背面也會顯示。
- **詞形變化與詞性家族**：針對多益 Part 5，小卡片與字庫會列出單字的變化（例如 chose、chosen，不規則的以粗體標出）與詞性家族（comply、compliance、compliant），點一下就能查。
- **韓文**：在韓文網頁雙擊單字，帶著助詞或語尾也查得到，例如 도와요 會打開 돕다。小卡片會顯示中文詞意、發音、漢字、程度、句型與例句。每種語言各有自己的字庫與複習。
- **日文**：在日文網頁雙擊單字的任何部分，變化過也查得到，例如 食べました 會打開 食べる。小卡片會顯示讀音、中文詞意、JLPT 程度、「～に慣れる」這類常用搭配，以及附翻譯的例句。振假名不會混進去。
- **總覽與統計**：連續天數、記得率、最近 16 週的紀錄、未來一週的量與最常忘記的字，另有 7、30、90 天的圖表與各考試的進度。
- **選擇題練習**：選最多 20 個字，在你存下的句子或例句裡選出這個字。離線也能用，答錯的字明天會再複習。
- **每日一句**：打開字庫就有一句附中文翻譯的例句，點句子裡的任何字，就能看意思並存進字庫。
- **自己決定要存什麼**：按下書籤圖示才會記錄，並一起存下原句與網址。
- **考試模式**：選擇多益、托福或雅思，該考試的標記會優先並突顯。其他單字都會留在字庫，也可以依考試篩選。
- **Flashcard 複習**：新的字隔天開始考。每次答「記得」，就隔更久再考：1、3、7、14、30 天。忘了的字當次會再考一次，隔天也會再考。每天最多 30 張，可以自己調整，擴充功能圖示會顯示還剩幾張。全部都能用鍵盤操作。
- **字庫**：點擴充功能圖示打開。直接看到今天要複習幾個字、每個字下次何時複習。可搜尋、排序、標為已學會、刪除（可復原）。
- **設定**：切換考試、選擇十種風格（簡單、適合上班的商務、動物世界、賽博龐克、K-pop、大航海、兩款手繪、兩款台系）與淺色或深色，以及匯出 CSV（可匯入 Anki）。
- **備份**：在設定選一個資料夾，每次存字或複習都會自動更新備份檔。還原時只會新增與合併，不會刪除任何字。

介面為繁體中文。

## 安裝

1. 從 [Releases](https://github.com/intervalrain/VocabMon/releases) 下載 zip 並解壓縮到固定的資料夾（或直接 clone 這個 repo）。
2. 打開 `chrome://extensions`（Edge：`edge://extensions`），開啟「開發人員模式」。
3. 「載入未封裝項目」，選這個資料夾（用 clone 的話，選裡面的 `extension` 資料夾）。
4. 重新整理已開著的網頁，再雙擊任一英文單字。

不需要 build。**移除擴充功能會一併刪除字庫**，請先選好備份資料夾。

## 隱私

字庫只存在你的瀏覽器裡。雙擊英文單字時，只會把那個單字送到 Tatoeba；如果不是考試單字，也會送到 Free Dictionary API。頁面上的其他內容都不會送出。韓文與日文單字直接在你的電腦上查詢。詳見 [PRIVACY.md](PRIVACY.md)

## 架構

Manifest V3，不需要 build，也沒有相依套件。

```
extension/content.js          雙擊、找出原句、顯示卡片
extension/background.js       查詢、快取、儲存、發音
extension/library.html        字庫頁
extension/review.js           複習卡片
extension/daily.js            每日一句
extension/dashboard.js        總覽與統計
extension/quiz.js             選擇題
site/                         官方網站：靜態頁面，沒有任何程式碼
extension/offscreen.js        播放音檔（網頁可能會擋音檔）
extension/lib/dictionary.js   內建字典與網路來源
extension/lib/languages.js    支援的語言，以及各自的考試與程度
extension/lib/lookup.js       依語言查對應的字典
extension/lib/korean.js       找出韓文單字的原形
extension/lib/japanese.js     找出日文單字的原形
extension/lib/styles.js       風格清單與小卡片的顏色
extension/lib/look.js         套用選擇的風格與明暗
extension/lib/schedule.js     決定每個字何時複習
extension/lib/practice.js     要考哪些字，以及作答後的改變
extension/lib/quiz.js         選項與挖空
extension/lib/stats.js        總覽與統計的數字
extension/lib/highlight.js    在原句裡找出單字
extension/lib/db.js           IndexedDB：每種語言一個字庫、查過的結果、設定
extension/lib/backup.js       備份檔：產生、檢查、合併
extension/lib/backup-file.js  寫入選擇的資料夾，以及還原
extension/lib/migrate.js      把舊版存的字更新成新格式
extension/lib/exams.js        支援的考試與標記
extension/lib/hant.js         簡體轉繁體
extension/lib/forms.js        詞形變化與詞性家族
extension/lib/usage.js        單字的常用文法
extension/lib/window.js       設定視窗的移動與分頁
extension/lib/trigger.js      決定何時打開小卡片
extension/lib/csv.js          匯出 CSV
extension/styles/             每種風格一個資料夾：顏色、字型、圖片
extension/fonts/              手寫等寬字型
extension/data/               字典檔：a.json 到 z.json 是英文，ko/ 是韓文，ja/ 是日文
scripts/build-site.mjs        用文件產生官方網站的隱私權政策、更新紀錄與資料來源
scripts/build_sentences.py    從 Tatoeba 產生選擇題的例句
scripts/build_data.py         用 ECDICT 與多益字表產生 extension/data
scripts/build_fonts.py        把字型裁切成需要的字
scripts/build_icons.py        把 design/*.svg 轉成 extension/icons
```

## 開發

需要 Node.js 24。測試不會連到任何字典服務：

```
npm test
```

要重建字典，先從 ECDICT 下載 `ecdict.csv`，把 TOEIC Service List 的「lemmatized for teaching」檔存成 `tsl.csv`，並安裝 `opencc`：

```
python3 -I scripts/build_data.py ecdict.csv tsl.csv extension/data
```

簡轉繁的對照表用 `scripts/build_hant.py` 從 OpenCC 的原始檔產生，英文解釋用 `scripts/build_english.py` 從 WordNet 3.0 產生，詞形變化與詞性家族用 `scripts/build_forms.py` 從 ECDICT 與 WordNet 產生，韓文字典用 `scripts/build_korean.py` 從《韓國語基礎辭典》的 JSON 下載檔產生。日文字典用 `scripts/build_japanese.py` 從 JMdict、中文維基詞典、JLPT 字表與 Tatoeba 產生。每日一句用 `node scripts/build_daily.mjs` 從 `scripts/data/` 的清單產生。

## 參與開發

功能需求與進度都在 [issues](https://github.com/intervalrain/VocabMon/issues) 與 [milestones](https://github.com/intervalrain/VocabMon/milestones) 上追蹤。從挑選 issue 到合併的完整步驟：[CONTRIBUTING.md](CONTRIBUTING.md)

## 資料來源與授權

程式碼採用 [MIT License](LICENSE)。`extension/data/` 裡的字典檔採用 CC BY-SA 4.0，其中 `extension/data/ko/` 採用 CC BY-SA 2.0 KR，見[授權說明](extension/data/LICENSE.txt)。字型採用各自的授權，附在 `extension/fonts/`。

| 內容 | 來源 | 授權 |
| --- | --- | --- |
| 中文詞意、音標、托福與雅思標記 | [ECDICT](https://github.com/skywind3000/ECDICT)，轉為繁體 | MIT |
| 多益標記 | [TOEIC Service List 1.2](https://www.newgeneralservicelist.com/toeic-service-list)，Browne, C. & Culligan, B. | CC BY-SA 4.0 |
| 考試單字的英文解釋、詞性家族 | [WordNet 3.0](https://wordnet.princeton.edu)，Princeton University | WordNet License |
| 其他英文解釋、發音 | [Free Dictionary API](https://dictionaryapi.dev)，來自 Wiktionary | CC BY-SA |
| 韓文字典、程度、句型與例句 | [韓國語基礎辭典](https://krdict.korean.go.kr)，韓國國立國語院，中文轉為繁體 | CC BY-SA 2.0 KR |
| 日文字典 | Electronic Dictionary Research and Development Group 的 [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html)，經由 [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | CC BY-SA 4.0 |
| 日文單字的中文詞意 | [中文維基詞典](https://zh.wiktionary.org)，經由 [kaikki.org](https://kaikki.org/zhwiktionary/)，轉為繁體；N5、N4 與缺少的字由 VocabMon 撰寫 | CC BY-SA 4.0 |
| JLPT 程度 | [Jonathan Waller](https://www.tanos.co.uk/jlpt/)，經由 [yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab) | CC BY-SA 4.0 |
| 日文例句與搭配 | [Tatoeba](https://tatoeba.org) | CC BY 2.0 FR |
| 例句、每日一句 | [Tatoeba](https://tatoeba.org)，轉為繁體，部分翻譯經過修改 | CC BY 2.0 FR |
| 簡轉繁對照表 | [OpenCC](https://github.com/BYVoid/OpenCC) | Apache 2.0 |
| 字型 | [霞鶩文楷 Mono TC](https://github.com/lxgw/LxgwWenkaiTC)（裁切版） | OFL 1.1 |
| 圖案中的韓文字 | [Black Han Sans](https://github.com/zesstype/Black-Han-Sans)（轉為外框） | OFL 1.1 |
| 字型 | [Comic Mono](https://github.com/dtinth/comic-mono-font)（裁切版） | MIT |

多益字表約 1,250 字，不含最基本的 2,800 字，所以很常見的字不會標記。這些字表都不是官方字表，韓文程度來自該辭典，並非 TOPIK 官方分級。JLPT 自 2010 年起沒有官方字表。TOEIC 與 TOEFL 是 ETS 的註冊商標，IELTS 是其所有者的商標，本專案未經上述單位認可或核准。
