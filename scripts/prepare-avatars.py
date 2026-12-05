"""Crop and normalize AI Moe Atlas turnarounds without redrawing them."""

import argparse
import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
LOCAL = ASSETS / "local"
CATALOG = json.loads((ASSETS / "characters.json").read_text(encoding="utf-8"))
SIZE = 240
INSET = 10
FRINGE = 5
FLOOR_SHADOWS = {"deepseek", "gemini", "kimi"}
ATLAS = "https://selinlee.github.io/ai-moe-atlas/zh/chibi/"


def download(asset):
    path = LOCAL / "originals" / (asset["id"] + ".png")
    if path.exists():
        content = path.read_bytes()
    else:
        with urlopen(asset["source"], timeout=45) as response:
            content = response.read(6_000_000)
    if hashlib.sha256(content).hexdigest() != asset["sha256"]:
        raise ValueError(f"{asset['id']}: original SHA-256 does not match the Atlas manifest")
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    with Image.open(io.BytesIO(content)) as image:
        if image.format != "PNG":
            raise ValueError(f"{asset['id']}: expected a PNG")
        return image.convert("RGB")


def extract_front(image, remove_floor_shadow):
    rgb = np.asarray(image)
    ink = rgb.min(axis=2) < 225
    labels, _ = ndimage.label(ink, structure=np.ones((3, 3)))
    areas = np.bincount(labels.ravel())
    areas[0] = 0
    views = np.argsort(areas)[-3:]
    if len(views) != 3 or areas[views].min() < image.width * image.height * 0.04:
        raise ValueError("Expected three distinct full-body silhouettes")
    bounds = ndimage.find_objects(labels)
    front = min(views, key=lambda view: bounds[view - 1][1].start)
    ys, xs = bounds[front - 1]
    if min(ys.start, image.height - ys.stop, xs.start, image.width - xs.stop) < FRINGE:
        raise ValueError("The front view reaches the edge of its source sheet")

    y = slice(ys.start - FRINGE, ys.stop + FRINGE)
    x = slice(xs.start - FRINGE, xs.stop + FRINGE)
    crop = rgb[y, x].astype(np.float32)
    cropped_labels = labels[y, x]
    # Filling enclosed regions keeps white hair, eyes, fabric and other white artwork.
    silhouette = ndimage.binary_fill_holes(cropped_labels == front)
    near_front = ndimage.distance_transform_edt(~silhouette)
    neighbors = np.isin(cropped_labels, views[views != front])
    # Two DeepSeek views overlap in x, so the connected outlines isolate the figures.
    outside_edge = ~silhouette & (near_front <= FRINGE)
    if neighbors.any():
        outside_edge &= near_front < ndimage.distance_transform_edt(~neighbors)

    darkness = 255 - crop.min(axis=2)
    alpha = silhouette.astype(np.float32)
    alpha[outside_edge] = np.clip((darkness[outside_edge] - 7) / 36, 0, 1)
    # Unmatte the anti-aliased perimeter so pale fringes do not show on dark cards.
    edge = outside_edge & (alpha > 0)
    opacity = alpha[edge, None]
    crop[edge] = np.clip((crop[edge] - 255 * (1 - opacity)) / opacity, 0, 255)
    if remove_floor_shadow:
        # Only the three sheets with a pale floor ellipse need this cleanup.
        # Keep the dark shoes and their surrounding anti-aliased edge pixels.
        near_shoe = ndimage.distance_transform_edt(~(silhouette & (darkness > 110)))
        floor_depth = np.arange(len(crop))[:, None] - (len(crop) - 33)
        floor_strength = np.clip(floor_depth / 12, 0, 1)
        alpha *= 1 - floor_strength * np.clip((near_shoe - 3) / 5, 0, 1)
    crop[alpha == 0] = 0
    rgba = np.dstack((crop, alpha * 255)).round().astype(np.uint8)
    front_image = Image.fromarray(rgba)
    return front_image.crop(front_image.getbbox()), (xs.start, ys.start, xs.stop, ys.stop)


def normalize(image):
    image.thumbnail((SIZE - 2 * INSET, SIZE - 2 * INSET), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE))
    canvas.paste(image, ((SIZE - image.width) // 2, SIZE - INSET - image.height))
    return canvas


def save_avatar(image, asset, path):
    metadata = PngImagePlugin.PngInfo()
    metadata.add_itxt("Title", asset["name"] + " front-view chibi")
    metadata.add_itxt("Source", asset["source"] + "\n" + ATLAS)
    credits = [author["name"] + " " + author["url"] for author in asset["credits"]]
    metadata.add_itxt("Author", "\n".join(credits + ["Turnaround adaptation: SelinLee / AI Moe Atlas"]))
    metadata.add_itxt("Rights", asset.get("licenseUrl", asset["rights"]))
    metadata.add_itxt("Changes", "Front-view isolation, background removal, and resampling")
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True, pnginfo=metadata)


def contact_sheet(images):
    tile = 172
    row = tile + 36
    sheet = Image.new("RGB", (tile * len(images), row * 2))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=15)
    for index, (asset, avatar) in enumerate(images):
        avatar = avatar.resize((tile, tile), Image.Resampling.LANCZOS)
        for theme, (background, ink) in enumerate((("#fffefe", "#434d58"), ("#0d1117", "#c9d1d9"))):
            x, y = index * tile, theme * row
            draw.rectangle((x, y, x + tile - 1, y + row - 1), fill=background)
            sheet.paste(avatar, (x, y), avatar)
            draw.text((x + tile // 2, y + tile + 15), asset["name"], fill=ink, font=font, anchor="mm")
    sheet.save(LOCAL / "avatars-all.png", optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", action="store_true", help="include local-only artwork in ignored output and QA sheet")
    args = parser.parse_args()
    images = []
    for asset in CATALOG:
        public = asset["rights"] == "CC-BY-NC-SA-4.0"
        if not public and not args.local:
            continue
        image, bounds = extract_front(download(asset), asset["id"] in FLOOR_SHADOWS)
        image = normalize(image)
        folder = ASSETS / "public" if public else LOCAL / "avatars"
        target = folder / (asset["id"] + ".png")
        save_avatar(image, asset, target)
        images.append((asset, image))
        print(f"{asset['id']:9} front {bounds} -> {target.relative_to(ROOT)} ({target.stat().st_size:,} bytes)")
    if args.local:
        contact_sheet(images)


if __name__ == "__main__":
    main()
