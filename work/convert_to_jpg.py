"""
Convert all non-jpg images in work/images to .jpg.

Handles name collisions: if a .jpg with the same base name already exists
(e.g. kasb_50410401.jpeg alongside kasb_50410401.jpg), the non-jpg file is
just deleted (the .jpg version is kept) instead of overwriting it.
"""
import os
from PIL import Image

IMG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "images")

# Extensions to convert to .jpg
CONVERT_EXTS = {".png", ".jpeg", ".webp"}

converted = []
deleted_dupes = []
skipped = []

for name in sorted(os.listdir(IMG_DIR)):
    src = os.path.join(IMG_DIR, name)
    if not os.path.isfile(src):
        continue

    ext = os.path.splitext(name)[1].lower()
    if ext not in CONVERT_EXTS:
        continue

    base = os.path.splitext(name)[0]
    dst = os.path.join(IMG_DIR, base + ".jpg")

    if os.path.exists(dst):
        # A .jpg with the same base name already exists — delete the dupe.
        os.remove(src)
        deleted_dupes.append(name)
        continue

    try:
        with Image.open(src) as im:
            # Flatten transparency onto white for PNG/WebP with alpha.
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                if im.mode == "P":
                    im = im.convert("RGBA")
                bg.paste(im, mask=im.split()[-1] if im.mode in ("RGBA", "LA") else None)
                im = bg
            elif im.mode != "RGB":
                im = im.convert("RGB")
            im.save(dst, "JPEG", quality=95)
        os.remove(src)
        converted.append(name)
    except Exception as e:
        skipped.append((name, str(e)))

print(f"Converted: {len(converted)}")
for n in converted:
    print(f"  {n} -> {os.path.splitext(n)[0]}.jpg")

print(f"\nDeleted duplicates (jpg already existed): {len(deleted_dupes)}")
for n in deleted_dupes:
    print(f"  {n}")

if skipped:
    print(f"\nSkipped (errors): {len(skipped)}")
    for n, err in skipped:
        print(f"  {n}: {err}")
