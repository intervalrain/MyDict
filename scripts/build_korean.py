"""Build extension/data/ko/*.json from the Korean Basic Dictionary (한국어기초사전), CC BY-SA 2.0 KR.

Usage: python3 -I scripts/build_korean.py <folder with the JSON files> extension/data/ko
Download them from https://krdict.korean.go.kr ("사전 전체 내려받기", JSON) and unzip them.
Needs the `opencc` command (brew install opencc).

A file holds the words whose first syllable starts with one consonant, 0 to 18 in the order of Unicode:
word -> [pronunciation, level, hanja, [[part of speech, meanings], ...], [[pattern, meaning], ...], [example, ...]].
Levels are 1 beginner, 2 intermediate, 3 advanced, "" none. bases.json maps the irregular bases of verbs and
adjectives to them: "A" is the base before 아/어, such as 도와, and "B" the one before (으)니, such as 도우.
"""
import collections, json, pathlib, re, subprocess, sys

source, out = map(pathlib.Path, sys.argv[1:3])
LEVELS = {"초급": "1", "중급": "2", "고급": "3"}
POS = {"명사": "名", "동사": "動", "형용사": "形", "부사": "副", "관형사": "冠", "의존 명사": "名", "감탄사": "嘆", "대명사": "代",
       "수사": "數", "보조 동사": "動", "보조 형용사": "形", "조사": "助"}
VERBS = {"동사", "형용사", "보조 동사", "보조 형용사"}
NONE = "(无对应词汇)"


def many(x):
    return [] if x is None else x if isinstance(x, list) else [x]


def feats(node):
    return {f["att"]: f.get("val") or "" for f in many(node.get("feat"))}


def entries():
    for path in sorted(source.glob("*.json")):
        for e in many(json.loads(path.read_text(encoding="utf-8"))["LexicalResource"]["Lexicon"]["LexicalEntry"]):
            f = feats(e)
            if f.get("lexicalUnit") != "단어" or f.get("partOfSpeech") not in POS:
                continue
            word = feats(many(e["Lemma"])[0])["writtenForm"]
            if not re.fullmatch("[가-힣]+", word):
                continue
            forms, sound = [], ""
            for w in many(e.get("WordForm")):
                wf = feats(w)
                if wf.get("type") == "발음":
                    sound = sound or wf.get("pronunciation", "")
                elif wf.get("type") == "활용":
                    forms += [wf.get("writtenForm", "")] + [feats(x).get("writtenForm", "") for x in many(w.get("FormRepresentation"))]
            senses = []
            for s in many(e.get("Sense")):
                sf = feats(s)
                zh = next((feats(q) for q in many(s.get("Equivalent")) if feats(q).get("language") == "중국어"), {})
                meaning = zh.get("lemma", "")
                if not meaning or meaning == NONE:
                    meaning = zh.get("definition", "").rstrip("。")
                examples = [(feats(x).get("type"), feats(x).get("example", "")) for x in many(s.get("SenseExample"))]
                if meaning:
                    senses.append((meaning, sf.get("syntacticPattern", "").strip(), examples))
            if senses:
                yield {"word": word, "level": LEVELS.get(f.get("vocabularyLevel"), ""), "origin": f.get("origin", ""), "pos": f["partOfSpeech"],
                       "sound": sound, "forms": [x for x in forms if x], "senses": senses}


def pattern(text):
    """1이 2를 돕다 -> N이/가 N을/를 돕다: how learners write it."""
    text = re.sub(r"\d이(?= )", "N이/가", text)
    for a, b in (("을", "을/를"), ("를", "을/를"), ("가", "이/가"), ("와", "와/과"), ("과", "와/과")):
        text = re.sub(rf"\d((?:[가-힣]+/)*){a}(?=[ )/])", rf"N\1{b}", text)
    text = re.sub(r"\d-", "V-", text)
    text = re.sub(r"\d", "N", text)
    return re.sub(r"(?<![가-힣])((?:N|/)(?:[가-힣]+/)*)(으로|로)(?=[ )/])", r"\1(으)로", text)


def jamo(c):
    n = ord(c) - 0xAC00
    return n // 588, n % 588 // 28, n % 28


words = collections.defaultdict(list)
for entry in entries():
    words[entry["word"]].append(entry)

# The current edition calls almost every word advanced. A word that is not among the common ones is no exam word.
# (The list holds the words with a level in the edition of 2019.)
common = set((pathlib.Path(__file__).parent / "data/korean-common.txt").read_text(encoding="utf-8").split())

shards = collections.defaultdict(dict)
bases = collections.defaultdict(set)
for word, group in words.items():
    group.sort(key=lambda e: (e["level"] or "9", -len(e["senses"])))
    level = group[0]["level"]
    if level == "3" and word not in common:
        level = ""
    lines, patterns, examples = [], [], []
    for e in group[:5]:
        meanings, seen = [], set()
        for m, _, _ in e["senses"]:  # each Chinese word once
            new = [x for x in m.split("，") if x not in seen]
            seen.update(new)
            if new:
                meanings.append("，".join(new))
        meanings = meanings[:3 if len(group) > 1 else 5]
        line = [POS[e["pos"]], "；".join(meanings) + (f"（{e['origin']}）" if e["origin"] and len(group) > 1 else "")]
        if line not in lines:
            lines.append(line)
        for meaning, p, found in e["senses"][:4]:
            p = pattern(p)
            if p and word in p and p not in (x[0] for x in patterns) and not re.fullmatch(r"N이/가 \S+", p):
                patterns.append([p, meaning.split("，")[0]])
            if level:
                examples += [t.strip() for kind, t in found if kind == "문장" and len(t.strip()) <= 40][:1]
        if e["pos"] in VERBS:
            stem = word[:-1]
            for form in map(str.strip, e["forms"]):
                if not re.fullmatch("[가-힣]+", form) or form.endswith("니다"):
                    continue
                if form.endswith("니"):
                    base = "B" + form[:-1]
                elif jamo(form[-1])[2] == 0 and jamo(form[-1])[1] in (0, 1, 4, 5, 6, 9, 10, 14, 15):
                    base = "A" + form
                else:
                    continue
                if base[1:] != stem and not (word.endswith("하다") and len(word) > 2):
                    bases[base].add(word)
    one = group[0]
    shards[jamo(word[0])[0]][word] = [one["sound"].replace("ː", "") if one["sound"].replace("ː", "") != word else "", level,
                                      one["origin"], lines, patterns[:4], examples[:2]]

out.mkdir(parents=True, exist_ok=True)
size = 0
for name, data in [*shards.items(), ("bases", {k: sorted(v) for k, v in sorted(bases.items())})]:
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    if name != "bases":
        text = subprocess.run(["opencc", "-c", "s2twp.json"], input=text, text=True, capture_output=True, check=True).stdout
        converted = json.loads(text)
        assert converted.keys() == data.keys()
        for w, row in converted.items():
            row[2] = data[w][2]  # the Chinese characters of Korean are Korean
        text = json.dumps(converted, ensure_ascii=False, separators=(",", ":"))
    (out / f"{name}.json").write_text(text + "\n", encoding="utf-8")
    size += len(text.encode())
rows = [r for s in shards.values() for r in s.values()]
print(len(rows), "words", collections.Counter(r[1] for r in rows), "with patterns", sum(bool(r[4]) for r in rows), f"{size / 1e6:.1f} MB raw")
