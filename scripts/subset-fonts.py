"""Cut the Google Fonts files down to what this site uses, and write them to src/fonts/.

Only needed when a font, a weight range or the character set changes. Needs
`pip install fonttools brotli`, and a folder holding the "latin" woff2 files that
Google Fonts serves for the families in FONTS:

    python3 scripts/subset-fonts.py path/to/downloaded/fonts
"""
import io
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# Basic Latin, common accented letters and the punctuation the copy uses. A character that is not
# here falls back to the next font in the stack, so add it before using it.
CHARS = "".join(map(chr, range(0x20, 0x7F))) + "\u00a0£©«·»×éèêëáàâäíìîïóòôöúùûüñçÉ–—‘’“”•…€™−←→↗"

# source file, output file, axis limits
FONTS = [
    ("archivo-latin.woff2", "archivo.woff2", {"wdth": (100, 125), "wght": (400, 800)}),
    ("jetbrains-mono-latin.woff2", "jetbrains-mono.woff2", {"wght": (400, 700)}),
]


def cut(source: str, target: str, limits: dict) -> None:
    options = subset.Options()
    options.layout_features = ["*"]
    font = TTFont(source)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=CHARS)
    subsetter.subset(font)
    buffer = io.BytesIO()
    font.flavor = None
    font.save(buffer)
    buffer.seek(0)
    font = instancer.instantiateVariableFont(TTFont(buffer), limits)
    font.flavor = "woff2"
    font.save(target)
    print(f"{target}: {os.path.getsize(target):,} bytes")


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(__file__), "..", "src", "fonts")
    os.makedirs(out, exist_ok=True)
    for source, target, limits in FONTS:
        cut(os.path.join(sys.argv[1], source), os.path.join(out, target), limits)
