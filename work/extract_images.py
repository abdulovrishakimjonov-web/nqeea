"""
Download kasb images from https://edu.profedu.uz/media/images/kasb_[code].{ext}
into work/images folder. For each code in code.csv, try .jpg, .png, .jpeg
and download the first one that returns HTTP 200. Process ALL codes, one at
a time (sequential, no concurrency). Already-downloaded codes are skipped.

Anti-blocking tricks:
- Random User-Agent per request
- Referer header set to the site root
- Accept / Accept-Language / Accept-Encoding headers mimicking a browser
- Random small delay between requests
- Session with retries
"""

import csv
import random
import time
from pathlib import Path

import requests
from urllib3.util.retry import Retry
from requests.adapters import HTTPAdapter

BASE_URL = "https://edu.profedu.uz/media/images/kasb_{code}.{ext}"
EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif", "gif", "bmp", "svg"]

HERE = Path(__file__).resolve().parent
CODES_CSV = HERE / "code.csv"
OUT_DIR = HERE / "images"
OUT_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENTS = [
    # Windows - Chrome
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 11.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",

    # Windows - Firefox
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:126.0) Gecko/20100101 Firefox/126.0",
    "Mozilla/5.0 (Windows NT 11.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0",

    # Windows - Edge
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
    "Mozilla/5.0 (Windows NT 11.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0",

    # macOS - Safari
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15",

    # macOS - Chrome
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",

    # Linux - Chrome
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Ubuntu; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",

    # Linux - Firefox
    "Mozilla/5.0 (X11; Linux x86_64; rv:126.0) Gecko/20100101 Firefox/126.0",
    "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:124.0) Gecko/20100101 Firefox/124.0",

    # Android - Chrome
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; Samsung Galaxy S23) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",

    # Android - Firefox
    "Mozilla/5.0 (Android 14; Mobile; rv:126.0) Gecko/126.0 Firefox/126.0",
    "Mozilla/5.0 (Android 13; Mobile; rv:124.0) Gecko/124.0 Firefox/124.0",

    # iOS - Safari
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",

    # Opera
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OPR/110.0.0.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OPR/110.0.0.0",
]



def random_headers():
    return {
        "User-Agent": random.choice(USER_AGENTS),
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,uz;q=0.8,ru;q=0.7",
        "Accept-Encoding": "gzip, deflate, br",
        "Referer": "https://edu.profedu.uz/",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
    }


def make_session():
    s = requests.Session()
    retry = Retry(
        total=1,
        backoff_factor=random.uniform(0.1, 0.2),
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET", "HEAD"),
    )
    adapter = HTTPAdapter(max_retries=retry)
    s.mount("https://", adapter)
    s.mount("http://", adapter)
    return s


def read_codes():
    codes = []
    with open(CODES_CSV, newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        for row in reader:
            if row and row[0].strip():
                codes.append(row[0].strip())
    return codes


def download_first(session, code):
    """Try each extension; download the first that returns 200. Return True if downloaded."""
    for ext in EXTENSIONS:
        url = BASE_URL.format(code=code, ext=ext)
        try:
            r = session.get(url, headers=random_headers(), timeout=15, stream=True)
        except requests.RequestException as e:
            print(f"  [{code}] error ({ext}): {e}")
            time.sleep(0.1)
            continue

        if r.status_code == 200 and r.content:
            out_path = OUT_DIR / f"kasb_{code}.{ext}"
            with open(out_path, "wb") as fh:
                for chunk in r.iter_content(chunk_size=8192):
                    if chunk:
                        fh.write(chunk)
            print(f"  [{code}] OK -> {out_path.name} ({len(r.content)} bytes)")
            r.close()
            return True
        else:
            print(f"  [{code}] {ext}: HTTP {r.status_code}")
            r.close()
        # small delay between extension attempts
        time.sleep(0.1)
    return False


def already_downloaded(code):
    """Return True if an image for this code already exists in OUT_DIR."""
    return any((OUT_DIR / f"kasb_{code}.{ext}").exists() for ext in EXTENSIONS)


def main():
    codes = read_codes()
    print(f"Loaded {len(codes)} codes from {CODES_CSV.name}")
    print(f"Output dir: {OUT_DIR}")

    session = make_session()
    downloaded = 0
    skipped = 0
    failed = 0

    for i, code in enumerate(codes, 1):
        print(f"[{i}/{len(codes)}] code={code}")
        if already_downloaded(code):
            skipped += 1
            print(f"  [{code}] already downloaded, skipping")
            continue
        if download_first(session, code):
            downloaded += 1
        else:
            failed += 1
            print(f"  [{code}] no image found for any extension")
        # delay between codes to avoid blocking
        time.sleep(0.5)

    print(f"\nDone. Downloaded {downloaded}, skipped {skipped}, failed {failed} into {OUT_DIR}")


if __name__ == "__main__":
    main() 
