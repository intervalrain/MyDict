"""Build extension/data/*.json from ECDICT and the TOEIC Service List.

Usage: python3 -I scripts/build_data.py ecdict.csv tsl.csv extension/data
Needs the `opencc` command (brew install opencc).

Each shard maps lowercase word -> [headword, phonetic, translation, lemma, exams]
(exams: "t" TOEFL, "b" TOEIC, "i" IELTS).
"""
import csv, json, pathlib, re, subprocess, sys

ecdict, tsl, out = sys.argv[1:4]
out = pathlib.Path(out)
csv.field_size_limit(10**9)

with open(tsl, encoding="utf-8-sig", errors="replace") as f:
    toeic = {r[0].strip().lower() for r in csv.reader(f) if r and re.fullmatch(r"[A-Za-z][A-Za-z' -]*", r[0].strip())}

shards, seen_toeic = {}, set()
with open(ecdict, encoding="utf-8") as f:
    for r in csv.DictReader(f):
        word, zh = r["word"], r["translation"]
        key = word.lower()
        if not zh or not re.fullmatch(r"[a-z][a-z' -]*", key):
            continue
        lemma = next((x[2:] for x in r["exchange"].split("/") if x.startswith("0:")), "")
        ranked = any(r[k] not in ("", "0") for k in ("collins", "bnc", "frq"))
        if not (r["tag"] or ranked or lemma or key in toeic):
            continue
        tags = r["tag"].split()
        exams = ("t" if "toefl" in tags else "") + ("b" if key in toeic else "") + ("i" if "ielts" in tags else "")
        shard = shards.setdefault(key[0], {})
        # "Polish"/"polish" share a key: keep the lowercase headword.
        if key in shard and word != key:
            continue
        if key in toeic:
            seen_toeic.add(key)
        shard[key] = [word, r["phonetic"], zh.replace("\\n", "\n"), "" if lemma == word else lemma, exams]

out.mkdir(parents=True, exist_ok=True)
for letter, shard in sorted(shards.items()):
    text = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
    text = subprocess.run(["opencc", "-c", "s2twp.json"], input=text, text=True, capture_output=True, check=True).stdout
    json.loads(text)
    (out / f"{letter}.json").write_text(text, encoding="utf-8")

rows = [e for s in shards.values() for e in s.values()]
print(f"{len(rows)} words, TOEFL {sum('t' in e[4] for e in rows)}, IELTS {sum('i' in e[4] for e in rows)}, TOEIC {sum('b' in e[4] for e in rows)}/{len(toeic)}")
print("TOEIC words missing from ECDICT:", sorted(toeic - seen_toeic)[:40])
