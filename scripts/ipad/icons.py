"""Render the home-screen icons (cream symbol on burgundy) from the designer's BI file.

Reads the 'symbol-default' artboard of symbol_261126_1.ai, crops to the symbol (above the DEFAULT caption)
and writes the home-screen icons and the native app's (ICON_SIZES_BY_DIR). Needs Ghostscript (gs).

  npm run ipad:icons            (uv run --with pillow --with pypdf --with zstandard python -I scripts/ipad/icons.py [path.ai])
"""

import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))  # -I drops the script dir from sys.path

from PIL import Image  # noqa: E402

from ai_artboards import artboard_page  # noqa: E402

DEFAULT_AI = "/Users/gyeyumin/2026 유민문서/2026-1 수업/브디프/BI정리/symbol_261126_1.ai"
REPO = HERE.parent.parent
# the sizes src/ipad/public/manifest.webmanifest and ios/Assets.xcassets/AppIcon.appiconset/Contents.json name
ICON_SIZES_BY_DIR = {
    REPO / "src" / "ipad" / "public": (180, 512),
    REPO / "ios" / "Assets.xcassets" / "AppIcon.appiconset": (1024,),
}
BURGUNDY, CREAM = (0x4F, 0x0C, 0x28), (0xFF, 0xFE, 0xE3)
CAPTION_Y = 1120  # px at 150 dpi: the caption starts below this line
FILL = 0.58  # symbol's longest side as a share of the icon


def main():
    ai = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_AI
    page = artboard_page(ai, "symbol-default")
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "page.png"
        subprocess.run(
            ["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pngalpha", "-r450",
             f"-dFirstPage={page}", f"-dLastPage={page}", f"-sOutputFile={png}", ai],
            check=True,
        )
        im = Image.open(png).convert("RGBA")
    alpha = im.split()[3].crop((0, 0, im.width, int(CAPTION_Y * im.width / 1443)))
    sym = alpha.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
    for out_dir, sizes in ICON_SIZES_BY_DIR.items():
        for size in sizes:
            k = size * FILL / max(sym.size)
            a = sym.resize((round(sym.width * k), round(sym.height * k)), Image.LANCZOS)
            bg = Image.new("RGB", (size, size), BURGUNDY)
            bg.paste(Image.new("RGB", a.size, CREAM), ((size - a.width) // 2, (size - a.height) // 2), a)
            bg.save(out_dir / f"icon-{size}.png")
            print(f"wrote {out_dir.relative_to(REPO)}/icon-{size}.png")


main()
