"""Build extension/data/ja/*.json, the Japanese dictionary.

Usage: python3 -I scripts/build_japanese.py <folder> extension/data/ja
The folder holds
- jmdict.json: jmdict-eng-common of https://github.com/scriptin/jmdict-simplified
- zh-1.jsonl, zh-2.jsonl: the entries 日語 and 日语 of the Chinese Wiktionary, from https://kaikki.org/zhwiktionary/
- n1.csv to n5.csv: the lists of https://github.com/stephenmk/yomitan-jlpt-vocab
- jpn_sentences_detailed.tsv.bz2, cmn_sentences_detailed.tsv.bz2, jpn-cmn_links.tsv.bz2 of https://downloads.tatoeba.org
Needs the `opencc` command (brew install opencc) and node. scripts/data/japanese.txt has the meanings written by hand.

A file holds the words whose first character has the same code modulo 32: [words, other spellings].
words: word -> [reading, level, "", [[part of speech, meanings], ...], [[pattern, meaning], ...],
[[example, translation, Tatoeba id], ...], class], where the class tells how a word is inflected: 1 ichidan, 5 godan,
k 来る, s する, i adjective, or v for a noun that する makes a verb. Some have two. Levels are 5 for N5 to 1 for N1, "" none.
other spellings: spelling or reading -> [[word, class, level], ...].
"""
import bz2, collections, csv, json, pathlib, re, subprocess, sys

# The phrases of OpenCC for Taiwan are made for software: 擴大 became 擴充套件. So only everyday words are replaced.
TAIWAN = {"自行車": "腳踏車", "打印": "列印", "軟件": "軟體", "硬件": "硬體", "網絡": "網路", "互聯網": "網際網路", "屏幕": "螢幕", "信息": "資訊",
          "意大利": "義大利", "塑料": "塑膠", "概率": "機率", "出租車": "計程車", "公交車": "公車", "短信": "簡訊", "錄像": "錄影", "視頻": "影片", "激光": "雷射",
          "鼠標": "滑鼠", "智能": "智慧", "肯尼亞": "肯亞", "沙特阿拉伯": "沙烏地阿拉伯", "數據庫": "資料庫"}


def traditional(lines):
    """Lines of Chinese in the characters and words of Taiwan."""
    text = subprocess.run(["opencc", "-c", "s2tw.json"], input="\n".join(lines), text=True, capture_output=True, check=True).stdout
    for a, b in TAIWAN.items(): text = text.replace(a, b)
    text = re.sub("(?<=[發說證表聲])明瞭", "明了", text)
    return text.removesuffix("\n").split("\n")


src, out = map(pathlib.Path, sys.argv[1:3])
here = pathlib.Path(__file__).parent
OK = re.compile(r"[ぁ-ゖァ-ヺー々〆ヶ㐀-鿿Ａ-Ｚａ-ｚ０-９]*[ぁ-ゖァ-ヺ々〆㐀-鿿][ぁ-ゖァ-ヺー々〆ヶ㐀-鿿Ａ-Ｚａ-ｚ０-９]*")
KANA = re.compile("[ぁ-ゖァ-ヺ]")
POS = [("v", "動"), ("adj-i", "い形"), ("adj-na", "な形"), ("adv", "副"), ("prt", "助"), ("conj", "接"), ("int", "嘆"), ("pn", "代"),
       ("ctr", "量"), ("suf", "接尾"), ("pref", "接頭"), ("exp", "句"), ("aux", "助動"), ("adj", "連體"), ("n", "名")]


def pos_of(tags):
    for tag in tags:
        for start, name in POS:
            if tag == start or tag.startswith(start) and not (start in ("n", "v") and tag[1:2] not in ("", "1", "5", "k", "s", "i", "t", "-")):
                return name
    return "名"


def class_of(tags):
    for t in tags:
        if t.startswith("v1"): return "1"
        if t.startswith("v5"): return "5"
        if t == "vk": return "k"
        if t in ("vs-i", "vs-s"): return "s"
        if t in ("adj-i", "adj-ix"): return "i"
    return ""


hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


def clean(gloss):
    """The meanings of one gloss. Many hold a whole entry of a printed dictionary: header, numbers and examples."""
    lines = [l.strip() for l in gloss.split("\n") if l.strip()]
    reading = ""
    if lines and re.search("【.*】", lines[0]):
        m = re.search("【(.*?)】", lines[0])
        reading = hira(re.sub("[^ぁ-ゖァ-ヺー]", "", m[1])) if m else ""
        rest = lines[0].split("】", 1)[1].strip()
        lines = ([rest] if rest else []) + lines[1:]
    marks = r"^[（(\[]?(?:(?:名|代|自|他|形動?|副|連[体體語语]|接[尾頭头続续]?|感|サ|五|四|上一|下一|力|カ|造|[数數]|助動?|[补補]動|ダ|ナ|ノ|ト|タルト|スル|変|サ[变變]|[动動][词詞]?)[\s·・，、/]*)+[)）\]]?\s*(?=\S)"
    strip = lambda l: re.sub(marks, "", l) if re.match(marks, l) and re.match(r"^[（(\[]?(名|代|自|他|形|副|連|接|感|造)[\s·・サ五上下動动接尾]", l) else l
    lines = [strip(l) for l in lines]
    lines = [l for l in lines if l and not re.fullmatch(r"[名代自他形動动副感接尾頭サ五上下一·・，、\s]+", l)]
    numbered = [m[1] for l in lines if (m := re.match(r"^[（(]?\d+[.．)）、]\s*(.+)", l))]
    chosen = numbered or lines[:1]
    result = []
    for l in chosen:
        l = strip(re.sub(r"^\d+[.．]\s*", "", l))
        l = re.sub(r"^\s*[〈<［\[（(][^〉>］\])）]{1,12}[〉>］\])）]\s*", "", l).strip("。．. ；;")
        l = re.sub(r"[（(][^（()）]*[ぁ-ゖァ-ヺ][^（()）]*[)）]", "", l).strip()
        if l and not KANA.search(l) and re.search("[㐀-鿿]", l) and len(l) <= 60 and not re.search("假名|羅馬字|罗马字|異體|异体|另[见見]|同「|的(過去|过去|連用|连用|[丁て]形)|日[语語]姓|姓氏$|行政區|町$|参照|參照", l):
            result.append(l)
    return reading, result


glosses = collections.defaultdict(list)
for name in ("zh-1.jsonl", "zh-2.jsonl"):
    for line in open(src / name, encoding="utf-8"):
        e = json.loads(line)
        if not OK.fullmatch(e["word"]) or e.get("pos") in ("name", "character", "romanization", "soft-redirect"):
            continue
        ruby = next((f for f in e.get("forms", []) if "canonical" in f.get("tags", []) and f.get("ruby")), None)
        known = ""
        if ruby:
            text, i = "", 0
            for kanji, kana in ruby["ruby"]:
                j = ruby["form"].find(kanji, i)
                if j < 0: break
                text += ruby["form"][i:j] + kana; i = j + len(kanji)
            known = hira(re.sub("[^ぁ-ゖァ-ヺー]", "", text + ruby["form"][i:]))
        for s in e.get("senses", []):
            if {"form-of", "alt-of", "obsolete", "archaic"} & set(s.get("tags", [])) or not s.get("glosses"):
                continue
            reading, found = clean(s["glosses"][-1])
            if found:
                glosses[e["word"]].append((reading or known, found))

own = {}
for line in (here / "data/japanese.txt").read_text(encoding="utf-8").splitlines():
    for pair in line.split(" | ") if not line.startswith("#") else []:
        w, zh = pair.split(" = ")
        assert w not in own, w
        own[w] = zh

levels = {}
for n in "54321":
    for r in csv.DictReader(open(src / f"n{n}.csv", encoding="utf-8")):
        levels.setdefault(r["jmdict_seq"], n)
        levels.setdefault((r["kanji"] or r["kana"], hira(r["kana"])), n)

jmdict = json.loads((src / "jmdict.json").read_text(encoding="utf-8"))["words"]
entries = []
for w in jmdict:
    kanji = [k["text"] for k in w["kanji"] if not {"rK", "sK", "iK", "oK"} & set(k["tags"]) and OK.fullmatch(k["text"])]
    kana = [k["text"] for k in w["kana"] if not {"rk", "sk", "ik", "ok"} & set(k["tags"])] or [w["kana"][0]["text"]]
    mostly = "uk" in w["sense"][0]["misc"] or not kanji
    main = kana[0] if mostly else kanji[0]
    if not OK.fullmatch(main):
        continue
    forms = [k["text"] for k in w["kanji"] + w["kana"] if OK.fullmatch(k["text"]) and "ok" not in k["tags"] and k["text"] != "今日は"]
    level = levels.get(w["id"]) or next((levels[k, hira(r)] for k in forms for r in kana if (k, hira(r)) in levels), "")
    entries.append((level, main, kana[0], mostly, kanji, forms, w["sense"]))
# The words that are learned first get the meanings written for them. A rare word may be spelled the same.
entries.sort(key=lambda e: -int(e[0] or 0))

words, alias, used, missing, english = {}, collections.defaultdict(dict), set(), [], 0
for level, main, reading, mostly, kanji, forms, senses in entries:
    names = [f"{main}({reading})"] + ([main] if main not in used else [])
    name = next((n for n in names if n in own), "")
    tags = [t for s in senses[:2] for t in s["partOfSpeech"]]
    if name:
        used.update({name, main} if "(" not in name else {name})
        text, pos = own[name], pos_of(senses[0]["partOfSpeech"])
        if text.startswith("助詞："):
            text, pos, level = text[3:], "助", "5"
        elif main in ("から", "まで", "ない", "さん"):
            pos, level = {"ない": "い形", "さん": "接尾"}.get(main, "助"), "5"
    else:
        zh = []
        for f in dict.fromkeys([main] + kanji + ([reading] if mostly else [])):
            options = glosses.get(f, [])
            same = [g for r, g in options if hira(reading) == r] or [g for r, g in options if not r and main not in words]
            if same:
                zh = list(dict.fromkeys(m for g in same for m in g))
                break
        seen, meanings = set(), []
        for m in zh[:6]:
            new = [x for x in re.split(r"[，,、；;]\s*", m) if x and x not in seen]
            seen.update(new)
            if new: meanings.append("，".join(new))
        text, pos = "；".join(meanings[:4]), pos_of(senses[0]["partOfSpeech"])
        if text:
            text = "\0" + text  # to be converted
        elif main in words and reading in (main, *words[main][0].split("・")):
            words[main][6] += class_of(tags) if class_of(tags) not in words[main][6] else ""  # いる is 居る and 要る
            continue
        elif level:
            missing.append(f"{level} {main}({reading}): {senses[0]['gloss'][0]['text']}")
            continue
        elif main in words:
            continue
        else:
            text = "; ".join(g["text"] for g in senses[0]["gloss"][:3])
            english += 1
    if not level and "exp" in senses[0]["partOfSpeech"]:  # 雨が降る would hide 雨
        continue
    cls = class_of(tags) or ("v" if "vs" in tags else "")
    row = [reading if reading != main else "", level, "", [[pos, text]], [], [], cls]
    old = words.get(main)
    if old and cls not in old[6]: old[6] += cls
    if old and row[0] and row[0] not in old[0].split("・"):  # 市場 is read いちば and しじょう
        if "・" not in old[0]: old[3][0][1] = old[3][0][1][:1].strip("\0") and f"（{old[0]}）{old[3][0][1]}" or f"\0（{old[0]}）{old[3][0][1][1:]}"
        old[3].append([pos, f"（{row[0]}）{text}" if text[0] != "\0" else f"\0（{row[0]}）{text[1:]}"])
        old[0] += "・" + row[0]
    elif not old:
        words[main] = row
    for f in dict.fromkeys(forms + ([hira(reading)] if hira(reading) not in forms else [])):
        if f != main: alias[f].setdefault(main, None)

for name, zh in own.items():
    if name not in used and zh.startswith("助詞："):
        words[name] = ["", "5", "", [["助", zh[3:]]], [], [], ""]
        used.add(name)
if missing: sys.exit("write the Chinese for\n" + "\n".join(missing))
print(len(words), "words", dict(collections.Counter(r[1] for r in words.values())), english, "with an English meaning")
unused = [n for n in own if n not in used]
if unused: sys.exit("not used: " + " ".join(unused))

# Only the Chinese is converted: 国 must stay 国 in a Japanese word.
cells = [c for r in words.values() for c in r[3] if "\0" in c[1]]
for c, line in zip(cells, traditional([c[1].replace("\0", "") for c in cells]), strict=True):
    c[1] = line

shards = [[{}, {}] for _ in range(32)]
for w, r in sorted(words.items()): shards[ord(w[0]) % 32][0][w] = r
for f, mains in sorted(alias.items()): shards[ord(f[0]) % 32][1][f] = [[m, words[m][6], words[m][1]] for m in mains]
out.mkdir(parents=True, exist_ok=True)
for i, s in enumerate(shards):
    (out / f"{i}.json").write_text(json.dumps(s, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def lines(name):
    with bz2.open(src / name, "rt", encoding="utf-8") as f:
        for line in f: yield line.rstrip("\n").split("\t")


japanese = {r[0]: r[2] for r in lines("jpn_sentences_detailed.tsv.bz2")}
chinese = {r[0]: r[2] for r in lines("cmn_sentences_detailed.tsv.bz2")}
pairs = {}
for a, b in lines("jpn-cmn_links.tsv.bz2"):
    if a in japanese and b in chinese and a not in pairs: pairs[a] = chinese[b]
converted = traditional(pairs.values())
pairs = dict(zip(pairs, converted, strict=True))
# The lookup of the extension itself finds the words in the sentences.
data = json.dumps([[i, t, pairs.get(i, "")] for i, t in japanese.items()], ensure_ascii=False)
subprocess.run(["node", here / "japanese_sentences.mjs", out], input=data, text=True, check=True)
