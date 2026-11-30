"""Card pictures for the classic packs: packs/classic/<app>/preview.png.

Copies each app's built-in UI to .preview/<app>, lays the pack over it, opens it in headless Edge
(mock-tauri.js stands in for the app) and saves a 640x400 PNG. AxNox Hub shows previews up to
about 120 KB, so bigger shots are re-encoded with fewer colours.

    python tools/previews.py [series_root]
"""
import shutil, subprocess, sys, tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SERIES = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
APPS = {"craft": "Axnox_Craft", "mail": "Axnox_Mail", "switch": "Axnox_Switch"}
MAX_BYTES = 118 * 1024


def shoot(index: Path, out: Path):
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "shot.png"
        subprocess.run(
            [str(EDGE), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
             f"--user-data-dir={tmp}", "--window-size=1280,800", "--virtual-time-budget=4000", f"--screenshot={raw}", index.as_uri()],
            check=True, capture_output=True,
        )
        img = Image.open(raw).convert("RGB").resize((640, 400), Image.LANCZOS)
    for colors in (None, 256, 128, 64):
        im = img if colors is None else img.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
        im.save(out, optimize=True)
        if out.stat().st_size <= MAX_BYTES:
            return out.stat().st_size
    raise SystemExit(f"{out} is still bigger than {MAX_BYTES} bytes")


def main():
    for app, repo in APPS.items():
        pack = ROOT / "packs" / "classic" / app
        view = ROOT / ".preview" / app
        shutil.rmtree(view, ignore_errors=True)
        shutil.copytree(SERIES / repo / "ui", view)
        for f in pack.iterdir():
            if f.suffix in (".css", ".js", ".html"):
                shutil.copy2(f, view / f.name)
        size = shoot(view / "index.html", pack / "preview.png")
        print(f"{app:7} preview.png {size // 1024} KB")


main()
