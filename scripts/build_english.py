"""Build extension/data/english/*.json, English definitions of the exam words, from WordNet 3.0.

Usage: python3 -I scripts/build_english.py <WordNet folder> extension/data

Run it after build_data.py, which decides what the exam words are. Each file maps
lowercase word -> [[part of speech, definition, example, synonyms], ...], most common meanings first.
"""
import collections, difflib, json, pathlib, re, sys

wordnet, data = map(pathlib.Path, sys.argv[1:3])
POS = {"noun": "noun", "verb": "verb", "adj": "adjective", "adv": "adverb"}
SENSES = 3  # per part of speech
ONLY_PLURAL = {"jeans": "jean", "trousers": "trouser", "tweezers": "tweezer"}

exam_words = {}
for path in sorted(data.glob("?.json")):
    for key, (_, _, _, lemma, exams) in json.loads(path.read_text(encoding="utf-8")).items():
        if exams:
            exam_words[key] = lemma.lower()

# How often each meaning was seen in tagged text.
counts = collections.Counter()
for line in (wordnet / "cntlist.rev").read_text().splitlines():
    key, _, count = line.split()
    counts[key] = int(count)
seen = collections.Counter()  # (word, offset, part of speech digit) -> count
for line in (wordnet / "index.sense").read_text().splitlines():
    key, offset, _, count = line.split()
    word, rest = key.split("%")
    seen[word, offset, "a" if rest[0] in "35" else rest[0]] += int(count)
DIGIT = {"noun": "1", "verb": "2", "adj": "a", "adv": "4"}


def spelled_like(a, b):
    """Whether two words are the same with another spelling, such as "negotiate" and "negociate"."""
    return difflib.SequenceMatcher(None, a.lower(), b.lower()).ratio() > 0.85


def meanings(word):
    stem = word[:-1] if len(word) > 4 else word  # also finds "negotiating" and "supplies"
    found = []
    for name, pos in POS.items():
        for offset in index[name].get(word.replace(" ", "_"), [])[:SENSES]:
            words, gloss = synsets[name][offset]
            definition, *examples = re.split(r'; "', gloss)
            # An example may use a synonym instead, which would confuse a learner.
            examples = [e.rstrip('"; ') for e in examples]
            example = next((e for e in examples if re.search(rf"\b{re.escape(stem)}", e, re.I)), "")
            others = [w for w in words if not spelled_like(w, word)][:3]
            found.append([seen[word.replace(" ", "_"), offset, DIGIT[name]], pos, definition.strip(" ;"), example, others])
    order = {}  # the part of speech that is used most comes first
    for count, pos, *_ in found:
        order[pos] = order.get(pos, 0) + count
    # Meanings of one field, such as "(computer science) ...", come after the general ones.
    found.sort(key=lambda m: (-order[m[1]], m[2].startswith("(")))
    return [m[1:] for m in found]


index, synsets = {}, {}
for name in POS:
    index[name], synsets[name] = {}, {}
    for line in (wordnet / f"index.{name}").read_text().splitlines():
        if line[0] != " ":
            f = line.split()
            index[name][f[0]] = f[-int(f[2]):]
    for line in (wordnet / f"data.{name}").read_text().splitlines():
        if line[0] != " ":
            fields, gloss = line.split(" | ", 1)
            f = fields.split()
            words = [re.sub(r"\(.*\)$", "", w).replace("_", " ") for w in f[4:4 + 2 * int(f[3], 16):2]]
            synsets[name][f[0]] = (words, gloss.strip())

out = data / "english"
out.mkdir(exist_ok=True)
shards, missing = collections.defaultdict(dict), []
for word, lemma in exam_words.items():
    found = next(filter(None, map(meanings, filter(None, [word, lemma, word.replace("-", ""), ONLY_PLURAL.get(word)]))), None)
    if found:
        shards[word[0]][word] = found
    else:
        missing.append(word)
for letter in "abcdefghijklmnopqrstuvwxyz":
    (out / f"{letter}.json").write_text(json.dumps(shards[letter], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(exam_words)} exam words, {len(exam_words) - len(missing)} defined, {sum(p.stat().st_size for p in out.glob('*.json'))} bytes")
print(len(missing), "missing:", " ".join(missing))
