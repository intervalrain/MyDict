"""Build extension/data/forms/*.json, the forms and the family of each common word, from ECDICT and WordNet 3.0.

Usage: python3 -I scripts/build_forms.py ecdict.csv <WordNet folder> extension/data

Run it after build_data.py. Each file maps lowercase word -> [forms, family]:
forms is [[kind, form, 1 if irregular], ...], kinds as in ECDICT: p past, d past participle, i -ing, s plural,
r comparative, t superlative. family is [[word, part of speech], ...], common words first.
"""
import collections, csv, json, pathlib, re, sys

ecdict, wordnet, data = map(pathlib.Path, sys.argv[1:4])
csv.field_size_limit(10**9)
COMMON = 15000    # words that get an entry, besides the exam words
IN_FAMILY = 20000  # how rare a word of a family may be
MOST = 6

# Families that WordNet lacks, and pairs that it links although their meanings differ.
MORE = """choose choice|succeed success successful successfully|success successful successfully|use useful usefully useless usage|
respect respectful respectfully respective respectively|lose loss|sell sale|give gift|prove proof|believe belief|
advise advice advisory|think thought thoughtful|live life|die death|long length lengthy|strong strength strengthen|
high height|wide width widen|deep depth deepen|broad breadth broaden|receive receipt recipient reception|
pursue pursuit|analyze analysis analyst analytical|expect expectation|proceed procedure process proceeds|
extend extension extensive extensively extent|expand expansion expansive|expense expensive expend expenditure|
benefit beneficial beneficiary|profit profitable profitability|please pleasure pleasant|vary various variety variation variable|
rely reliable reliably reliability|notify notification notice|know knowledge knowledgeable|consume consumer consumption|
assume assumption|subscribe subscriber subscription|describe description descriptive|permit permission|
submit submission|admit admission|renew renewal|approve approval|propose proposal proposition|arrive arrival|
refer reference referral|recommend recommendation|responsible responsibility responsibly|deliver delivery"""
APART = """confident:confidential confide|confidence:confidential confide|confidential:confidentially confide|considerable:consider|considerably:consider|
succeed:succession successive successively successor|success:succession successive successively successor|general:generality|
accessible:accession|access:accession|booklet:booking booker|bound:boundary boundless|bug:buggy|bulb:bulbous|butter:butt buttery|calculation:calculus|
cart:carter|clerk:clergy|circulate:circle circular|circulation:circle circular|classify:classy classless class|cleaner:cleanly|conform:conformation|
container:content continent|contain:content continent|continental:contain|contraction:contractor contractual contracting|convey:conveyancer|
deduct:deduce|defect:defection defector|disposal:disposition|dispose:disposition|extinguisher:extinction|extinguish:extinction|exceptional:except|exception:except|
fitness:fitter fitting|generic:genus|incur:incursion|intently:intend|integral:integer|integrate:integer|intern:internment internist|lighter:lightly lightness|luggage:lug|
nap:nappy|notify:notice noticeable|notification:notice noticeable|officially:officialdom|partial:parting|part:parting|patent:patently|presenter:presence presently|
present:presently|reception:receptor|recipient:receptor receptive|receive:receptor|recreation:recreate|reservation:reservist|reserve:reservist|
revolutionize:revolt revolve|revolution:revolt revolve|sew:sewer|sewer:sew sewing|signature:signify|sleeve:sleeveless|spite:spiteful|submission:submissive|submit:submissive|
substantially:substance|substantial:substance|sweater:sweat sweating|teller:telling|terminal:term|toner:tone tonic tonal|tow:tower|tower:tow|tropical:trope|
urgent:urge urging|urgency:urge urging|vacant:vacation|vacancy:vacation|vacate:vacation vacationer|vacation:vacant vacancy vacate|voucher:vouch|willingness:will|willing:will|
promptly:prompting|conductor:conducting|wellness:well|disable:disablement|deliver:deliverance|delivery:deliverance|depart:department|departure:department|
tend:tender tenderness tenderly|tendency:tender|tender:tend tendency|tenderness:tend|let:letter|letter:let|must:musty|musty:must"""
WRONG_FORMS = {"arc", "bound", "stadium"}  # as given by ECDICT

more = collections.defaultdict(set)
for group in MORE.replace("\n", "").split("|"):
    words = group.split()
    for word in words:
        more[word] |= set(words) - {word}
apart = {k: set(v.split()) for k, v in (x.split(":") for x in APART.replace("\n", "").split("|"))}

rows = {}
for path in data.glob("?.json"):
    rows.update(json.loads(path.read_text(encoding="utf-8")))
NEVER = 10**6
rank, exchange = {}, {}
with open(ecdict, encoding="utf-8") as f:
    for r in csv.DictReader(f):
        word = r["word"]
        if word in rows:
            rank[word] = min((int(r[k]) for k in ("bnc", "frq") if r[k] not in ("", "0")), default=NEVER)
            exchange[word] = dict(x.split(":", 1) for x in r["exchange"].split("/") if ":" in x)

# Links between words, and how often each word is used as each part of speech.
synsets, links, uses = {}, collections.defaultdict(set), collections.defaultdict(collections.Counter)
for name, pos in (("noun", "n"), ("verb", "v"), ("adj", "a"), ("adv", "r")):
    for line in (wordnet / f"data.{name}").read_text().splitlines():
        if line[0] == " ":
            continue
        f = line.split(" | ")[0].split()
        end = 4 + 2 * int(f[3], 16)
        words = [re.sub(r"\(.*\)$", "", w) for w in f[4:end:2]]
        pointers = [f[i:i + 4] for i in range(end + 1, end + 1 + 4 * int(f[end]), 4)]
        synsets[pos, f[0]] = words, pointers
        for word in words:
            uses[word][pos] += 0.01
for (pos, _), (words, pointers) in synsets.items():
    for symbol, offset, other, ends in pointers:
        if symbol in "+\\" and ends != "0000":
            a, b = words[int(ends[:2], 16) - 1], synsets[other, offset][0][int(ends[2:], 16) - 1]
            links[a].add(b)
            links[b].add(a)
for line in (wordnet / "index.sense").read_text().splitlines():
    key, _, _, count = line.split()
    word, rest = key.split("%")
    uses[word]["nvara"[int(rest[0]) - 1] if rest[0] != "4" else "r"] += int(count)


def allowed(word):
    return re.fullmatch("[a-z]+", word) and word in rows and rank.get(word, NEVER) <= IN_FAMILY


def neighbors(word):
    found = {w for w in links[word] if w[:3] == word[:3]}
    kinds = uses[word]
    if "n" in kinds or "v" in kinds:
        found |= {word + "ful", word + "fully"} | ({word + "less"} if "n" in kinds else set())
    if "a" in kinds:
        found |= {word + "ly", re.sub("y$", "ily", word), word + "ness"}
    return found - apart.get(word, set())


def family(word):
    near = neighbors(word)
    found = near | {far for w in near if allowed(w) for far in neighbors(w)}
    found = found - apart.get(word, set()) | more[word]
    # "accepted" is a form of "accept" and is shown there.
    found = [w for w in found if w != word and allowed(w) and uses[w] and rows[w][3].lower() != word]
    # Nor "purchasing" next to "purchase", unless it is a common word of its own, such as "training".
    found = [w for w in found if not (w.endswith("ing") and rows[w][3] and rank[w] > 3000)]
    # One spelling is enough: "apologize", "traveler" and "jewelry".
    found = [w for w in found if not {re.sub("is(e|ation|er)$", r"iz\1", w), w.replace("ll", "l"), w.replace("ller", "l")} - {w} & {*found, word}]
    found.sort(key=lambda w: (w not in more[word], rank[w]))
    return [[w, uses[w].most_common(1)[0][0]] for w in found[:MOST]]


def regular(word, kind):
    """The forms that a learner would expect."""
    y = re.search("[^aeiou]y$", word)
    stems = {word, word + word[-1]}
    if kind in "pd":
        return {word[:-1] + "ied"} if y else {word + "d"} if word[-1] == "e" else {s + "ed" for s in stems}
    if kind == "s":
        return {word[:-1] + "ies"} if y else {word + "es"} if re.search("(s|x|z|ch|sh|o)$", word) else {word + "s"}
    if kind in "rt":
        end = {"r": "er", "t": "est"}[kind]
        return {word[:-1] + "i" + end} if y else {word + end[1:]} if word[-1] == "e" else {s + end for s in stems}
    return None  # -ing is always regular


def forms(word):
    found = []
    given = exchange.get(word, {})
    for kind in "pdisrt":
        form = given.get(kind, "")
        if not re.fullmatch("[a-z' -]+", form) or word in WRONG_FORMS:
            continue
        if not uses[word] or kind in "pdi" and "v" not in uses[word] or kind in "rt" and uses[word].most_common(1)[0][0] not in "ar":
            continue
        expected = regular(word, kind)
        irregular = expected is not None and form not in expected
        # Everyone knows a regular plural, and some do not exist, such as "informations".
        if kind == "s" and (not irregular or form == word):
            continue
        found.append([kind, form, int(irregular)])
    return found


shards = collections.defaultdict(dict)
for word in sorted(rows):
    if (rows[word][4] or rank.get(word, NEVER) <= COMMON) and re.fullmatch("[a-z]+", word) and rows[word][0] == word:
        entry = [forms(word), family(word)]
        if entry[0] or entry[1]:
            shards[word[0]][word] = entry
out = data / "forms"
out.mkdir(exist_ok=True)
for letter in "abcdefghijklmnopqrstuvwxyz":
    (out / f"{letter}.json").write_text(json.dumps(shards[letter], separators=(",", ":")), encoding="utf-8")
every = {w: e for s in shards.values() for w, e in s.items()}
print(len(every), "words,", sum(bool(e[0]) for e in every.values()), "with forms,", sum(bool(e[1]) for e in every.values()), "with a family")
toeic = [w for w in rows if "b" in rows[w][4]]
print("TOEIC:", len(toeic), "words,", sum(bool(every.get(w, [0])[0]) for w in toeic), "with forms,", sum(bool(every.get(w, [0, 0])[1]) for w in toeic), "with a family")
