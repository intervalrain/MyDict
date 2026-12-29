"""Chinese in the characters and words of Taiwan, for the scripts that build dictionaries.

The words come from TWPhrases.txt of OpenCC, https://github.com/BYVoid/OpenCC (Apache License 2.0), which is made for
software: 類型 becomes 型別 there, and a 窗口 in a wall 視窗. In scripts/data/taiwan-words.txt such words are marked
with "computing", and those that are wrong anywhere were removed or changed.
Needs the `opencc` command (brew install opencc).
"""
import pathlib, re, subprocess

everyday, computing = {}, {}
for line in (pathlib.Path(__file__).parent / "data/taiwan-words.txt").read_text(encoding="utf-8").splitlines():
    if line and line[0] != "#":
        word, new, *mark = line.split("\t")
        computing[word] = new
        if not mark: everyday[word] = new
LONGEST = max(map(len, computing))


def replace(text, words):
    """Replace words from left to right. The longest word of either list counts, so that 納米比亞 is not 納米."""
    parts, i = [], 0
    while i < len(text):
        n = next((n for n in range(min(LONGEST, len(text) - i), 1, -1) if text[i:i + n] in computing), 1)
        part = text[i:i + n]
        parts.append(words.get(part, part))
        i += n
    return "".join(parts)


def traditional(texts):
    """Convert texts of one or more lines. A line that starts with [计], as in ECDICT, has computer terms."""
    texts = list(texts)
    lines = "\n".join(texts)
    done = subprocess.run(["opencc", "-c", "s2tw.json"], input=lines, text=True, capture_output=True, check=True).stdout
    done = re.sub("(?<=[發說證表聲])明瞭", "明了", done)
    done = [replace(line, computing if line.startswith("[計]") else everyday) for line in done.split("\n")]
    result, at = [], 0
    for text in texts:
        n = text.count("\n") + 1
        result.append("\n".join(done[at:at + n]))
        at += n
    return result
