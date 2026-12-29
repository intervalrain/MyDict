"""Build extension/data/hant.json, which turns Simplified into Traditional Chinese as used in Taiwan.

Usage: python3 -I scripts/build_hant.py <OpenCC>/data/dictionary extension/data
The files come from https://github.com/BYVoid/OpenCC (Apache License 2.0).

The result has two steps, applied in order. Each maps a phrase to its replacement; a phrase that is
only converted character by character has an empty one, but still marks where a word ends.
"""
import json, pathlib, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))  # python3 -I does not add it
from chinese import everyday

source, out = map(pathlib.Path, sys.argv[1:3])


def read(name):
    lines = (source / name).read_text(encoding="utf-8").splitlines()
    return {k: v.split(" ")[0] for k, v in (l.split("\t")[:2] for l in lines if l and l[0] != "#")}


def pack(characters, phrases):
    each = lambda text: "".join(characters.get(c, c) for c in text)
    single = {**{k: v for k, v in phrases.items() if len(k) == 1}, **characters}
    return {**single, **{k: "" if v == each(k) else v for k, v in phrases.items() if len(k) > 1}}


# Without the computer terms that are wrong or odd in everyday sentences: a menu in a restaurant (菜單), good news (好消息).
taiwan = everyday

# As in OpenCC, the words that Taiwan replaces are also words when splitting Simplified text.
simplified = read("TSCharacters.txt")
regional = {"".join(simplified.get(c, c) for c in word): word for word in taiwan if len(word) > 1}

steps = [
    pack(read("STCharacters.txt"), {**regional, **read("STPhrases.txt")}),
    pack(read("TWVariants.txt"), {**read("TWVariantsPhrases.txt"), **taiwan}),
]
path = out / "hant.json"
path.write_text(json.dumps(steps, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print([len(s) for s in steps], path.stat().st_size)
