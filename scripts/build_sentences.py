"""Build extension/data/sentences/*.json, the English sentences with a Chinese translation that the practice asks with.

Usage: python3 -I scripts/build_sentences.py <folder> extension/data/sentences
The folder holds eng_sentences_detailed.tsv.bz2, cmn_sentences_detailed.tsv.bz2 and eng-cmn_links.tsv.bz2
of https://downloads.tatoeba.org. Needs the `opencc` command (brew install opencc).

A file has the exam words with one letter: word -> [[sentence, translation, Tatoeba id], ...], best first.
"""
import bz2, collections, json, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))  # python3 -I does not add it
from chinese import traditional

src, out = map(pathlib.Path, sys.argv[1:3])
data = pathlib.Path(__file__).parent.parent / "extension/data"
# Violent, sexual, rude or political: not in a tool for students.
UNFIT = re.compile(r"\b(sex\w*|rap(e|ed|ist)|suicid\w*|kill\w*|murder\w*|nazis?|hitler|porn\w*|prostitut\w*|whore|bitch|fuck\w*|shit\w*|damn|nigg\w*|naked|nude|drunk|condoms?|penis|vagina|breasts?|jews?|terroris\w*|stupid|idiots?|hang(ed)? (him|her|my)self|taiwan\w*|china'?s?|tibet\w*)\b", re.I)


def read(name):
    with bz2.open(src / name, "rt", encoding="utf-8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


rows = {}
for letter in "abcdefghijklmnopqrstuvwxyz":
    rows.update(json.loads((data / f"{letter}.json").read_text(encoding="utf-8")))
exam = {w for w, row in rows.items() if row[4]}
english = {r[0]: r[2] for r in read("eng_sentences_detailed.tsv.bz2")
           if 5 <= len(r[2].split()) <= 16 and r[2][0].isupper() and r[2][-1] in ".?!" and not UNFIT.search(r[2])}
chinese = {r[0]: r[2] for r in read("cmn_sentences_detailed.tsv.bz2") if len(r[2]) >= 4}
pairs = {}
for en, zh in read("eng-cmn_links.tsv.bz2"):
    if en in english and zh in chinese: pairs.setdefault(en, zh)
ids = sorted(pairs, key=int)
zhs = dict(zip(ids, traditional(chinese[pairs[i]].strip() for i in ids), strict=True))

terms = lambda zh: {t for t in re.split(r"[^㐀-鿿]+", zh) if len(t) >= 2}
meanings = {w: terms(rows[w][2]) for w in exam}
found = collections.defaultdict(list)
for i in ids:
    text = english[i]
    for token in {t.lower() for t in re.findall(r"[A-Za-z]+(?:['’-][A-Za-z]+)*", text)}:
        row = rows.get(token)
        for word in {token, row[3].lower() if row and row[3] else token} & exam:
            # A translation with a listed meaning shows that the word is used in that sense.
            sense = any(t in zhs[i] for t in meanings[word])
            found[word].append((not sense, abs(len(text.split()) - 9), int(i)))

files = collections.defaultdict(dict)
for word in sorted(found):
    files[word[0]][word] = [[english[str(i)], zhs[str(i)], i] for *_, i in sorted(found[word])[:3]]
out.mkdir(parents=True, exist_ok=True)
for letter in "abcdefghijklmnopqrstuvwxyz":
    (out / f"{letter}.json").write_text(json.dumps(files[letter], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
sense = sum(not min(v)[0] for v in found.values())
print(len(exam), "exam words,", len(found), "with sentences,", sense, "in a listed sense")
