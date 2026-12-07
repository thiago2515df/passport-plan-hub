"""Local OCR for the supported split-panel flight quote layout. No network."""
import datetime as dt
import io
import json
import os
import re
import subprocess
import sys
import unicodedata
import warnings

from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 8_000_000
MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split()
CODES = "LA JJ G3 AD 2Z TP AR AV CM AA DL UA AC AF KL IB UX EK QR AZ LH LX".split()
TIME = r"\b(?:[01]\d|2[0-3]):[0-5]\d\b"

def clean(text):
    return "".join(ch for ch in unicodedata.normalize("NFD", text) if not unicodedata.combining(ch)).upper()

def ocr(image, mode=11, whitelist=None):
    image = ImageOps.autocontrast(ImageOps.grayscale(image), cutoff=1)
    scale = min(4, max(1, 2800 / image.width), 2400 / image.height)
    image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
    image = ImageOps.expand(image, border=12, fill=255)
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    cmd = ["tesseract", "stdin", "stdout", "--psm", str(mode), "-l", "eng"]
    if whitelist:
        cmd.extend(["-c", f"tessedit_char_whitelist={whitelist}"])
    return clean(subprocess.run(cmd, input=buf.getvalue(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               env={"PATH": "/usr/bin:/bin", "OMP_THREAD_LIMIT": "1"},
                               timeout=4, check=True).stdout.decode("utf-8", "replace"))

def only(values):
    distinct = set(values)
    return next(iter(distinct)) if len(distinct) == 1 else None

def date(text):
    m = re.search(r"\b(\d{1,2})\s+(?:DE\s+)?(" + "|".join(MONTHS).upper() + r")\.?\s+(?:DE\s+)?(20\d{2})\b", text)
    if not m:
        return None
    try:
        return dt.date(int(m[3]), MONTHS.index(m[2].lower()) + 1, int(m[1])).isoformat()
    except ValueError:
        return None

def itinerary_time(text):
    """Parse a duration printed in a dedicated duration field, not from local clocks."""
    durations = []
    for hours, minutes in re.findall(r"\b(\d{1,2})\s*(?:H|:)\s*([0-5]\d)\b", text):
        if int(hours) or int(minutes):
            durations.append(f"{int(hours)}h {minutes}min")
    return only(durations)

def parse_azul_connection(text):
    """Read only expanded Azul legs with explicit per-leg airport/time rows."""
    heading = re.match(r"\s*(IDA|VOLTA)\b([^\n]*)", text)
    if not heading:
        return None
    direction = "out" if heading[1] == "IDA" else "back"
    depart_date = date(heading[2])
    if not depart_date:
        return None
    matches = list(re.finditer(r"\bAZUL\s+(AD)\s*[- ]?\s*(\d{2,5})\b", text))
    if not 1 <= len(matches) <= 4:
        return None
    arrival_line = re.search(r"(?m)^\s*CHEGADA[^\n]*", text)
    arrival_date = date(arrival_line.group(0)) if arrival_line else None
    journey_duration = itinerary_time(arrival_line.group(0)) if arrival_line else None
    summary = text[:matches[0].start()]
    legs = []
    for i, match in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        block = text[match.end():end]
        rows = []
        for line in block.splitlines():
            row = re.match(r"\s*(" + TIME + r")\s+([A-Z]{3})(\s*)(?=[A-Z])", line)
            if row and (row[3] or re.search(r"\b" + row[2] + r"\b", summary)):
                rows.append((row[1], row[2]))
        if len(rows) != 2 or rows[0][1] == rows[1][1]:
            return None
        (departure, airport_from), (arrival, airport_to) = rows
        duration_match = re.search(r"\b(\d{1,2})H\s*([0-5]\d)\b", block)
        legs.append({"direction":direction,"airline":"Azul Linhas Aéreas","flightNumber":f"AD {match[2]}",
                     "from":airport_from,"to":airport_to,"departureDate":depart_date if i == 0 else None,
                     "arrivalDate":arrival_date if i == len(matches)-1 else None,"departure":departure,"arrival":arrival,
                     "duration":f"{duration_match[1]}h {duration_match[2]}min" if duration_match else None,
                     "journeyDuration":journey_duration if i == 0 else None,
                     "stops":None,"travelClass":None,"fareCategory":None,
                     "baggage":{"personal":None,"carryOn":None,"checked":None}})
    if not all(left["to"] == right["from"] for left,right in zip(legs,legs[1:])):
        return None
    return {"legs":legs,"totalPrice":None,"perPersonPrice":None,"currency":None,"confidence":0.5,
            "notes":["Leitura local: confira cada trecho, a conexão e as datas. Não há preço legível neste formato."]}

def parse(image):
    # Only interpret the known layout: clear IDA and VOLTA headings on the left
    # and a POR PESSOA / TOTAL sidebar on the right. Unknown layouts need review.
    ratio = image.width / image.height
    if 0.55 <= ratio <= 1.8:
        return parse_azul_connection(ocr(image, 6))
    if not 2.5 <= ratio <= 4.5:
        return None
    def crop(x0, y0, x1, y1):
        return image.crop(tuple(round(f * n) for f, n in [(x0, image.width), (y0, image.height),
                                                         (x1, image.width), (y1, image.height)]))
    headers = [ocr(crop(0, a, .76, b)) for a, b in ((.025,.22),(.50,.70))]
    costs = ocr(crop(.79,.075,.974,.46), 6)
    if not re.search(r"\bIDA\b",headers[0]) or not re.search(r"\bVOLTA\b",headers[1]) or "POR PESSOA" not in costs:
        return None
    def money(pattern):
        return only(float(v.replace(".", "").replace(",", ".")) for v in re.findall(
            pattern+r"\s*[\n ]*(?:BRL|R\$)\s*([\d.]+,\d{2})\b", costs))
    legs = []
    for direction, header, top, bottom in zip(("out","back"), headers, (.314,.782),(.421,.871)):
        codes = list(dict.fromkeys(re.findall(r"\b([A-Z]{3})\s+-\s+[A-Z]",header)))
        flight = ocr(crop(.065,top,.124,bottom), 7, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ")
        number = only(f"{a} {b}" for a,b in re.findall(r"\b("+"|".join(CODES)+r")\s*[- ]?\s*(\d{2,5})\b",flight))
        departures = re.findall(TIME, ocr(crop(.145,top,.205,bottom),7,"0123456789:"))
        arrivals = re.findall(TIME, ocr(crop(.359,top,.405,bottom),7,"0123456789:"))
        center = ocr(crop(.215, max(0, top - .034), .35, min(1, bottom + .04)), 6)
        direct = re.search(r"(?m)^\s*(?:VOO\s+)?DIRETO\s*$", center)
        stop_count = only(re.findall(r"\b([1-9])\s*PARADAS?\b", center))
        stops = ("Direto" if direct and not stop_count else
                 ("1 parada" if stop_count == "1" else f"{stop_count} paradas") if stop_count and not direct else None)
        legs.append({"direction":direction,"airline":None,"flightNumber":number,
                     "from":codes[0] if len(codes)==2 else None,"to":codes[1] if len(codes)==2 else None,
                     "departureDate":date(header),"arrivalDate":None,
                     "departure":only(departures),"arrival":only(arrivals),"duration":itinerary_time(center),
                     "stops":stops,"travelClass":None,"fareCategory":None,
                     "baggage":{"personal":None,"carryOn":None,"checked":None}})
    if not any(l["from"] or l["flightNumber"] for l in legs):
        return None
    return {"legs":legs,"totalPrice":money(r"\bTOTAL"),"perPersonPrice":money(r"\bPOR PESSOA"),
            "currency":"BRL","confidence":0.5,
            "notes":["Leitura local: confira os dados na imagem antes de aplicar. Campos não confirmados ficaram em branco."]}

if __name__ == "__main__":
    try:
        limit = 6_000_000
        data = sys.stdin.buffer.read(limit + 1)
        if not data or len(data) > limit:
            raise ValueError("image size")
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            source = Image.open(io.BytesIO(data), formats=["PNG","JPEG","WEBP"])
            result = parse(ImageOps.exif_transpose(source).convert("RGB"))
        print(json.dumps(result, ensure_ascii=False))
    except Exception:
        sys.exit(2)
