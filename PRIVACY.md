# 隱私權政策 / Privacy Policy

最後更新 / Last updated: 2026-12-30

**中文**

本擴充功能與它的練習網站都沒有分析追蹤，也沒有收集資料的伺服器，開發者不會收到任何資料。

- 按下「儲存」時，單字、原句、網址與頁面標題會存在瀏覽器的 IndexedDB。查過的字典結果、你的設定與複習紀錄也會存在那裡。
- 雙擊英文單字時，該單字會送到 api.tatoeba.org 查詢；英文解釋沒有內建的字，也會送到 api.dictionaryapi.dev。原句、網址與頁面的其他內容不會送出。這兩個服務和任何網站一樣，會看到你的 IP 位址。韓文與日文單字只在你的電腦上查詢，不會送出。
- 播放發音時，音檔從字典服務提供的網址載入；沒有音檔時，使用瀏覽器的語音功能；電腦上沒有該語言的語音時，瀏覽器可能會用它自己的線上語音。
- 如果你選了備份資料夾，字庫、複習紀錄與設定也會存成該資料夾裡的一個檔案。資料夾若由雲端硬碟同步，檔案也會傳到那裡。
- 按下「用這些字出題」並確認後，你選的單字、這些字存下的句子，以及語言、考試與風格的設定，會交給在你瀏覽器裡打開的 VocabMon 網站（vocabmon-tw.vercel.app），答錯的字會傳回擴充功能。網址、頁面標題與其他單字不會交給網站。題目在你的瀏覽器裡產生，單字與句子不會上傳；網站只下載所需的字典檔案，檔名最多透露單字的第一個字母或分組。網站由 Vercel 代管，它和任何網站主機一樣，會看到你的 IP 位址。沒有按這個按鈕，擴充功能就不會與網站往來。
- 移除擴充功能，即可刪除瀏覽器裡的上述資料。備份檔會留著，需要自行刪除。

**English**

The extension and its practice website have no analytics and no server that collects data. The developer receives no data.

- When you press Save, the word, its sentence, the page address and the page title are kept in IndexedDB in your browser. Dictionary answers, your settings and your review history are kept there too.
- When you double-click an English word, that word is sent to api.tatoeba.org to look it up, and also to api.dictionaryapi.dev if its English definition is not bundled. The sentence, the page address and the rest of the page are not sent. Like any website, both services can see your IP address. Korean and Japanese words are looked up on your computer and are not sent.
- Pronunciation is loaded from the address given by the dictionary service. If there is none, the browser's speech feature is used. If your computer has no voice for the language, the browser may use an online voice of its own.
- If you choose a backup folder, your library, review history and settings are also written to a file there. If a cloud drive syncs that folder, it receives the file.
- When you press 用這些字出題 and confirm, the words you chose, the sentences saved with them, and your settings for the language, the exam and the style go to the VocabMon website (vocabmon-tw.vercel.app) that opens in your browser, and the words you get wrong come back to the extension. Page addresses, page titles and other words do not go to the website. The questions are made in your browser, and the words and sentences are not uploaded; the website only downloads the dictionary files it needs, whose names tell at most the first letter or the group of a word. Vercel hosts the website and, like any web host, can see your IP address. The extension has no contact with the website unless you press the button.
- Removing the extension deletes the data above from your browser. A backup file stays until you delete it.
