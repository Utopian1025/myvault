"""Offline rebuild only. Use fonttools[woff] 4.69.1 on the two original OFL TTFs.
    python scripts/subset-lettering.py path/to/upstreams
The app ships the renamed WOFF2 subsets and licenses, never downloads fonts.
"""
import hashlib
import re
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

BASE = Path(__file__).resolve().parents[1] / "renderer"
OUT = BASE / "art" / "fonts"
SOURCES = (
    # https://github.com/google/fonts/tree/main/ofl/mashanzheng
    ("MaShanZheng-Regular.ttf", "6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb", "Brush"),
    # https://github.com/lxgw/LxgwWenKai-Screen/releases/tag/v1.530
    ("LXGWWenKaiScreen.ttf", "abd13364163e3cd84372b333f2fdcee9efb848634668f1c0ce5788dcd059ee61", "Ledger")
)


def build(src, wanted):
    for name, sha, variant in SOURCES:
        source = src / name
        if hashlib.sha256(source.read_bytes()).hexdigest() != sha:
            raise ValueError("Check font version and licence before upgrading " + name)
        font = TTFont(source, recalcTimestamp=False)
        options = subset.Options()
        options.name_IDs = ["*"]
        options.name_languages = ["*"]
        options.name_legacy = True
        options.hinting = False
        options.layout_features = []
        used = wanted.intersection(font.getBestCmap())
        job = subset.Subsetter(options=options)
        job.populate(unicodes=used)
        job.subset(font)
        # Preserve upstream authorship and OFL notices, discard legacy localized
        # family names and assign a distinct PostScript name to each derivative.
        family = "Desktopia " + variant
        postscript = family.replace(" ", "") + "-Regular"
        table = font["name"]
        table.names = [n for n in table.names if n.nameID not in (1, 2, 3, 4, 6, 16, 17, 18, 20, 21, 22, 25)]
        for i, value in {1: family, 2: "Regular", 3: postscript + "-" + sha[:8], 4: family + " Regular",
                         6: postscript, 16: family, 17: "Regular"}.items():
            for platform, encoding, language in [(3, 1, 0x409), (3, 1, 0x804), (1, 0, 0)]:
                table.setName(value, i, platform, encoding, language)
        font.flavor = "woff2"
        path = OUT / (variant.lower() + ".woff2")
        font.save(path)
        readback = TTFont(path)
        assert used.issubset(readback.getBestCmap())
        assert readback["name"].getBestFamilyName() == family
        print(f"{path.name} {len(used)} codepoints, {path.stat().st_size} bytes")
        missing = sorted(c for c in wanted - used if 0x4e00 <= c <= 0x9fff)
        print("CJK fallback:", "".join(map(chr, missing)))


if __name__ == "__main__":
    files = [*BASE.glob("*.css"), *BASE.glob("*.html"), *(BASE / "js").glob("*.js"), BASE.parent / "changelog.json"]
    text = "".join(re.sub(r"/\*.*?\*/|(?m:^[ \t]*//[^\n]*)", "", f.read_text("utf-8"), flags=re.S) for f in files)
    text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), text)
    wanted = set(range(32, 127)) | set(map(ord, text + "·、，；。！（）《》？『』“”‘’—…：％／～℃°×＋－"))
    build(Path(sys.argv[1]), wanted)
