"""Generate AfriFlow icons from the official transparent artwork.

Windows, Android legacy launchers and ordinary web icons have no plate.
Original silhouette with a subtle soft shadow; no white or other drawn contour.
Only maskable platform icons need a solid bleed/background.
"""
from pathlib import Path
from functools import lru_cache
import hashlib
import json
import re
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "logo.png"
logo = Image.open(source).convert("RGBA")
logo = logo.crop(logo.getbbox())
MASTER = 512


@lru_cache(maxsize=8)
def master(small, fraction, maskable):
    # Oversampling preserves the distinctive map and ribbons at small sizes.
    artwork = logo.copy()
    side = round(MASTER * fraction)
    artwork.thumbnail((side, side), Image.Resampling.LANCZOS)
    graphic = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))
    graphic.alpha_composite(artwork, ((MASTER - artwork.width) // 2, (MASTER - artwork.height) // 2))
    alpha = graphic.getchannel("A")
    # No keyline or outline. The soft, low-opacity shadow adds local
    # separation on light/colored backgrounds without altering the artwork.
    canvas = Image.new("RGBA", (MASTER, MASTER), (23, 50, 39, 255) if maskable else (0, 0, 0, 0))
    soft = alpha.filter(ImageFilter.GaussianBlur(6 if small else 4)).point(lambda a: round(a * .30))
    shadow = Image.new("RGBA", canvas.size, (14, 38, 27, 0))
    shadow.putalpha(soft)
    canvas.alpha_composite(shadow, (0, 3))
    canvas.alpha_composite(graphic)
    return canvas

def render(size, fraction=.86, maskable=False):
    return master(size <= 48, fraction, maskable).resize((size, size), Image.Resampling.LANCZOS)


def main():
    windows = ROOT / "desktop" / "assets"
    windows.mkdir(parents=True, exist_ok=True)
    ico_sizes = [16, 24, 32, 48, 64, 96, 128, 256]
    # One ICO containing a transparent artwork for every Windows DPI.
    icon = render(256, fraction=.97)
    icon.save(windows / "icon.png")
    icon.save(windows / "icon.ico", format="ICO", sizes=[(n,n) for n in ico_sizes],
              append_images=[render(n, fraction=.97) for n in ico_sizes if n != 256])

    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, pixels in densities.items():
        folder = ROOT / "android" / "app" / "src" / "main" / "res" / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        render(pixels, fraction=.72).save(folder / "ic_launcher.png")

    web = ROOT / "icons"
    web.mkdir(parents=True, exist_ok=True)
    render(192, fraction=.97).save(web / "icon-192-v3.png")
    render(512, fraction=.97).save(web / "icon-512-v3.png")
    # Maskable icons are cropped by platforms to a circle/squircle, therefore
    # put the mark inside the safe region with brand-green full bleed.
    render(512, fraction=.62, maskable=True).save(web / "icon-512-maskable-v3.png")
    render(180, fraction=.84).save(web / "apple-touch-icon-v3.png")
    # Chrome and other PWA clients compare manifest icon URLs, not only pixels.
    # Keep the application ID, scope and start URL unchanged; version by content.
    def versioned(name):
        return "./icons/" + name + "?v=" + hashlib.sha256((web / name).read_bytes()).hexdigest()[:16]

    manifest_path = ROOT / "manifest.webmanifest"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for icon_entry in manifest["icons"]:
        name = icon_entry["src"].split("?", 1)[0].rsplit("/", 1)[-1]
        icon_entry["src"] = versioned(name)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    index_path = ROOT / "index.html"
    html = index_path.read_text(encoding="utf-8")
    for name in ("icon-192-v3.png", "apple-touch-icon-v3.png"):
        html, count = re.subn(r'(?<=href=")\./icons/' + re.escape(name) + r'(?:\?v=[a-f0-9]+)?(?=")', versioned(name), html)
        if count != 1:
            raise ValueError(f"Expected exactly one HTML icon reference: {name}")
    index_path.write_text(html, encoding="utf-8")
    (ROOT / "tools" / "app-icons-source.sha256").write_text(hashlib.sha256(source.read_bytes()).hexdigest() + "\n", encoding="ascii")
    print("AfriFlow transparent app icons generated (no contour).")


if __name__ == "__main__":
    main()
