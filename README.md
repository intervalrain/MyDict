# MyDict

Chrome extension：雙擊網頁上的英文單字，看中文詞意、音標、發音、英文解釋與例句，按「儲存」存進自己的字庫。多益／托福單字會有標記。

## 安裝

1. 打開 `chrome://extensions`，開啟右上角「開發人員模式」
2. 按「載入未封裝項目」，選 `extension/` 資料夾
3. 重新整理已開著的網頁，雙擊任一英文單字；點工具列圖示可打開字庫

更新時按「重新載入」。**移除 extension 會一併刪除字庫**，請先匯出 CSV。

## 隱私

字庫（單字、原句、網址）只存在本機 IndexedDB。雙擊時，會把該**單字**送到 Free Dictionary API 與 Tatoeba 查詢，不送原句和網址。

## 開發

`npm test` 跑單元測試，不需安裝套件。重建內建字典（需要 `brew install opencc`）：

    python3 -I scripts/build_data.py ecdict.csv tsl.csv extension/data

## 資料來源與授權

| 內容 | 來源 | 授權 |
|---|---|---|
| 中文詞意、音標、托福標記 | [ECDICT](https://github.com/skywind3000/ECDICT)，轉為繁體 | MIT, © 2025 Linwei |
| 多益標記 | [TOEIC Service List 1.2](https://www.newgeneralservicelist.com/toeic-service-list), Browne, C. & Culligan, B. | CC BY-SA 4.0 |
| 英文解釋、發音 | [Free Dictionary API](https://dictionaryapi.dev)／Wiktionary | CC BY-SA |
| 例句 | [Tatoeba](https://tatoeba.org) | CC BY 2.0 FR |

多益標記是「基礎 2,800 字以外、多益常見」的約 1,250 字，所以很基本的字不會標。兩份考試字表都不是 ETS 官方字表。
