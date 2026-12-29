"""Cut the handwritten fonts down to the characters that the extension needs.

Usage: python3 scripts/build_fonts.py ComicMono.ttf ComicMono-Bold.ttf LXGWWenKaiMonoTC-Regular.ttf
Needs: pip install fonttools brotli
"""
import pathlib
import sys

from fontTools import subset

ROOT = pathlib.Path(__file__).parent.parent / "extension"
OUT = ROOT / "fonts"


def wanted():
    files = [*ROOT.glob("data/?.json"), *ROOT.glob("*.js"), *ROOT.glob("*.html"), *ROOT.glob("lib/*.js")]
    chars = set("".join(f.read_text(encoding="utf-8") for f in files))
    # The 5,401 common characters of Big5, for example sentences from the web.
    for lead in range(0xA4, 0xC7):
        for trail in [*range(0x40, 0x7F), *range(0xA1, 0xFF)]:
            if (lead, trail) <= (0xC6, 0x7E):
                chars.add(bytes([lead, trail]).decode("big5"))
    # Latin letters, phonetics and punctuation, also in full width.
    for first, last in [(0x20, 0x17F), (0x250, 0x36F), (0x2010, 0x203F), (0x3000, 0x302F), (0xFF00, 0xFF60)]:
        chars.update(map(chr, range(first, last + 1)))
    return "".join(sorted(c for c in chars if c.isprintable()))


text = wanted()
for source, name in zip(sys.argv[1:], ["comic-mono", "comic-mono-bold", "wenkai-mono-tc"], strict=True):
    options = subset.Options(flavor="woff2", drop_tables=["FFTM", "meta", "DSIG"])
    font = subset.load_font(source, options)
    cutter = subset.Subsetter(options)
    cutter.populate(text=text)
    cutter.subset(font)
    subset.save_font(font, OUT / f"{name}.woff2", options)
    print(name, (OUT / f"{name}.woff2").stat().st_size)
