#!/usr/bin/env python3
"""One offline sync of the documented RateHawk sandbox hotel, without dumping credentials or API content."""
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit

HID = 10004834
HOSTS = {"cdn.ratehawk.net", "cdn.worldota.net"}

def photos_for(payload):
    body = payload.get("data", [])
    if isinstance(body, dict):
        body = body.get("hotels") or body.get("items") or [body]
    if not isinstance(body, list):
        return []
    hotel = next((x for x in body if isinstance(x, dict) and x.get("hid") == HID), {})
    images = hotel.get("images_ext") or hotel.get("images") or []
    photos = []
    for image in images:
        raw = image.get("url") if isinstance(image, dict) else image
        if not isinstance(raw, str):
            continue
        url = urlsplit(raw.replace("{size}", "640x400"))
        if (url.scheme == "https" and url.netloc in HOSTS and not url.query and not url.fragment
            and re.fullmatch(r"/t/[a-z0-9]+/(?:content|extranet)/[a-z0-9/_-]+\.(jpeg|jpg|png|webp)", url.path, re.I)
            and url.geturl() not in photos):
            photos.append(url.geturl())
    return photos[:12]

def main():
    try:
        pairs = dict(line.strip().split("=", 1) for line in Path(sys.argv[1]).read_text().splitlines()
                     if "=" in line and not line.lstrip().startswith("#"))
        kid = pairs["RATEHAWK_SANDBOX_KEY_ID"].strip().strip("\"'")
        key = pairs["RATEHAWK_SANDBOX_API_KEY"].strip().strip("\"'")
        if kid != "1592" or not key or key.startswith("COLE_"):
            raise ValueError()
        result = subprocess.run(
            ["curl", "-q", "--config", "-", "--basic", "--silent", "--max-time", "25",
             "--header", "Content-Type: application/json", "--data", json.dumps({"hids": [HID], "language": "en"}),
             "--write-out", "\n%{http_code}", "https://api-sandbox.ratehawk.com/api/content/v1/hotel_content_by_ids/"],
            input="user = " + json.dumps(kid + ":" + key) + "\n", text=True, capture_output=True, timeout=30)
        raw, _, code = result.stdout.rpartition("\n")
        if result.returncode or code != "200":
            print("Catálogo sandbox: HTTP " + (code if code.isdigit() else "sem resposta"), file=sys.stderr)
            return 1
        payload = json.loads(raw)
        if payload.get("status") != "ok":
            err = payload.get("error")
            print("Catálogo sandbox: " + (err if isinstance(err, str) and re.fullmatch(r"[a-z_]{1,60}", err) else "resposta não confirmada"), file=sys.stderr)
            return 1
        photos = photos_for(payload)
        if not photos:
            print("Catálogo sandbox: não retornou fotos para o hotel de teste.", file=sys.stderr)
            return 1
        Path(sys.argv[2]).write_text("RATEHAWK_SANDBOX_PHOTOS='" + json.dumps(photos, separators=(",", ":")) + "'\n")
        print(f"Catálogo sandbox: {len(photos)} fotos do hotel de teste.")
        return 0
    except (OSError, KeyError, ValueError, IndexError, subprocess.TimeoutExpired):
        print("Não foi possível sincronizar as fotos de sandbox.", file=sys.stderr)
        return 1

if __name__ == "__main__":
    sys.exit(main())

