"""Turns scripts/data/usage.txt, which is written by hand, into extension/data/usage.json.

Usage: python3 scripts/build_usage.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

words = {}
for line in (ROOT / 'scripts/data/usage.txt').read_text(encoding='utf-8').splitlines():
    if not line or line.startswith('#'):
        continue
    word, patterns = line.split(' | ')
    assert word not in words, f'{word} is there twice'
    words[word] = [pattern.split(' = ') for pattern in patterns.split('；')]
    assert all(len(pattern) == 2 for pattern in words[word]), line

text = json.dumps(dict(sorted(words.items())), ensure_ascii=False, separators=(',', ':'))
(ROOT / 'extension/data/usage.json').write_text(text + '\n', encoding='utf-8')
print(len(words), 'words,', sum(map(len, words.values())), 'patterns')
