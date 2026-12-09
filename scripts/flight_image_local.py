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

def time_label(value):
    # A four-digit run only makes sense here immediately before an airport code.
    h, m = (value[:2], value[-2:])
    return f"{h}:{m}" if h.isdigit() and m.isdigit() and int(h) < 24 and int(m) < 60 else None

def generic_leg(direction, airline, number, from_code=None, to_code=None, departure=None, arrival=None,
                departure_date=None, arrival_date=None, duration=None, stops=None, journey_duration=None):
    return {"direction":direction,"airline":airline,"flightNumber":number,"from":from_code,"to":to_code,
            "departureDate":departure_date,"arrivalDate":arrival_date,"departure":departure,"arrival":arrival,
            "duration":duration,"stops":stops,"journeyDuration":journey_duration,"travelClass":None,"fareCategory":None,
            "baggage":{"personal":None,"carryOn":None,"checked":None}}

def safe_single_price(text, label):
    found = re.findall(label+r"\s*[\n ]*(?:BRL|R\$)\s*([\d.]+,\d{2})\b",text)
    return only(float(v.replace(".","").replace(",",".")) for v in found)

def generic_result(legs, text):
    if not legs or len(legs) > 4:
        return None
    total = safe_single_price(text,r"(?m)^\s*(?:VALOR\s+)?TOTAL\b")
    person = safe_single_price(text,r"\bPOR PESSOA")
    return {"legs":legs,"totalPrice":total,"perPersonPrice":person,
            "currency":"BRL" if total is not None or person is not None else None,"confidence":0.4,
            "notes":["Leitura local parcial: confira os campos encontrados e complete somente o que faltar."]}

def printed_status(text):
    direct = re.search(r"\bDIR[EA]TO\b", text) and not re.search(r"\bNAO\s+DIR[EA]TO\b", text)
    count = only(re.findall(r"\b([1-9])\s*PARADAS?\b", text))
    if direct and not count:
        return "Direto"
    if count and not direct:
        return "1 parada" if count == "1" else f"{count} paradas"
    return None

def hours_field(text):
    # Some cards print exactly 2h instead of 2h00.
    exact = itinerary_time(text)
    if exact:
        return exact
    hours = only(re.findall(r"\b(\d{1,2})\s*H\b(?!\s*\d)", text))
    return f"{int(hours)}h" if hours and int(hours) else None

def compact_cards(lines, direction, airline, departure_date):
    """Read a compact airline card even when OCR puts its status on another row."""
    legs = []
    time_row = re.compile(r"^[^A-Z0-9]*(" + TIME + r")\s*(.*?)\s*(" + TIME + r")[^A-Z0-9]*$")
    city_codes = re.compile(r"^([A-Z]{3})\s+(?:[A-Z0-9<>-]{1,2}\s+)?([A-Z]{3})$")
    flight_code = r"(?<![A-Z])(" + "|".join(CODES) + r")\s*[- ]?\s*(\d{2,5})\b"
    for i, line in enumerate(lines[:-1]):
        clock = time_row.fullmatch(line)
        if not clock:
            continue
        airports = city_codes.fullmatch(lines[i + 1])
        if not airports or airports[1] == airports[2]:
            continue
        # Don't let another card donate its status or header.
        labels = lines[i + 2] if i + 2 < len(lines) and not re.search(TIME, lines[i + 2]) else ""
        status = printed_status(labels)
        duration = hours_field(clock[2])
        header = lines[i - 1] if i else ""
        number = only(f"{code} {digits}" for code, digits in re.findall(flight_code, header))
        if not (airline or number) or not (duration or status):
            continue
        # A cropped header can show day/month without a year: don't guess the year.
        legs.append(generic_leg(direction, airline, number, airports[1], airports[2],
                                clock[1], clock[3], departure_date or date(header),
                                duration=duration, stops=status))
    return legs

def generic_read(text, sparse=""):
    # Restrict airport-less and unlabeled pairs to recognizable flight cards.
    airline = next((name for pat,name in [(r"\bLATAM(?:\s*PASS)?\b","LATAM Airlines"),
                  (r"\bGOL\b","GOL Linhas Aéreas"),(r"\bAZUL\b","Azul Linhas Aéreas"),
                  (r"\bTAP\b","TAP Air Portugal"),(r"\bAVIANCA\b","Avianca")]
                  if re.search(pat, text+"\n"+sparse)),None)
    headings = list(re.finditer(r"(?m)^\s*(IDA|VOLTA)\b([^\n]*)",text))
    sections = [(("out" if h[1]=="IDA" else "back"), date(h[2]),
                 text[h.end():headings[i+1].start() if i+1<len(headings) else len(text)])
                for i,h in enumerate(headings)] if headings else [("unknown",None,text)]
    legs=[]
    airport_time=r"(?m)^[^A-Z0-9\n]*((?:[01]\d|2[0-3]):?[0-5]\d)\s+([A-Z]{3})(\s*)(?=[A-Z])"
    marker=r"(?m)^.*?\b(?:LATAM|AZUL|GOL|TAP|AVIANCA)\b[^\n]{0,28}?\b("+"|".join(CODES)+r")\s*[- ]?\s*([0-9SIOBTZGQ]{3,6})\b[^\n]*$"
    for direction,departure_date,section in sections:
        markers=list(re.finditer(marker,section))
        summary=section[:markers[0].start()] if markers else section
        arrival_header=re.search(r"(?m)^\s*CHEGADA[^\n]*",section)
        footer=arrival_header[0] if arrival_header else ""
        arrival_date=date(footer)
        journey=hours_field(footer.split("|")[-1]) if "|" in footer else None
        if markers:
            extracted=[]
            for i,m in enumerate(markers):
                block=section[m.end():markers[i+1].start() if i+1<len(markers) else len(section)]
                rows=[(time_label(row[1]),row[2]) for row in re.finditer(airport_time,block)
                      if row[3] or re.search(r"\b"+row[2]+r"\b",section[:m.start()] + "\n"+ summary)]
                if len(rows)!=2 or rows[0][1]==rows[1][1]:
                    # Preserve unambiguous departures; do not treat one ambiguous row as arrival.
                    if rows:
                        rows=rows[:1]
                    else:
                        rows=[]
                before,after=rows[0] if rows else (None,None),rows[1] if len(rows)==2 else (None,None)
                number=f"{m[1]} {m[2]}" if m[2].isdigit() else None
                has_route=bool(before[1] or after[1] or number)
                if not has_route:
                    continue
                duration_text=next((line for line in block.splitlines() if re.search(r"\b\d{1,2}\s*H\b|\b\d{1,2}H\d{2}\b",line) and not re.search(r"CONEX|CHEGADA",line)), "")
                extracted.append(generic_leg(direction,airline,number,before[1],after[1],before[0],after[0],
                              departure_date if i==0 else None,arrival_date if i==len(markers)-1 else None,
                              hours_field(duration_text) or (journey if len(markers)==1 else None),
                              printed_status(summary) if len(markers)==1 else None,journey if i==0 else None))
            # Never let a broken segment chain be mistaken for a return itinerary.
            if len(extracted)>1 and not all(a["to"] and a["to"]==b["from"] for a,b in zip(extracted,extracted[1:])):
                first,last=extracted[0],extracted[-1]
                extracted=[generic_leg(direction,airline,None,first["from"],last["to"],first["departure"],last["arrival"],
                            departure_date,arrival_date,journey,printed_status(summary))]
            legs.extend(extracted)
            continue
        # A compact card shows a times row, then airport/status row.
        lines=[line.strip() for line in section.splitlines() if line.strip()]
        for i,line in enumerate(lines[:-1]):
            pair=re.findall(TIME,line)
            route=re.search(r"\b([A-Z]{3})\s+(DIR[EA]TO|[1-9]\s+PARADAS?)\s+([A-Z]{3})\b",lines[i+1])
            if len(pair)==2 and route and route[1]!=route[3]:
                center=line[line.find(pair[0])+5:line.rfind(pair[1])]
                legs.append(generic_leg(direction,airline,None,route[1],route[3],pair[0],pair[1],
                                        departure_date,None,hours_field(center),printed_status(route[2])))
        if not any(x["direction"]==direction for x in legs):
            legs.extend(compact_cards(lines, direction, airline, departure_date))
        if not markers and not any(x["direction"]==direction for x in legs) and (airline or headings):
            # Unknown format: use only explicit departure/arrival labels rather than pairing unrelated clocks.
            departure = only(re.findall(r"\b(?:SAIDA|PARTIDA|EMBARQUE)\s*:?\s*("+TIME+r")",section))
            arrival = only(re.findall(r"\b(?:CHEGADA|DESEMBARQUE)\s*:?\s*("+TIME+r")",section))
            from_code = only(re.findall(r"\bORIGEM\s*:\s*([A-Z]{3})\b",section))
            to_code = only(re.findall(r"\bDESTINO\s*:\s*([A-Z]{3})\b",section))
            if departure or arrival or (from_code and to_code and from_code!=to_code):
                legs.append(generic_leg(direction,airline,None,from_code,to_code,departure,arrival,departure_date,arrival_date))
    if not headings and len(legs)==2 and legs[0]["from"] and legs[0]["from"]==legs[1]["to"] and legs[0]["to"]==legs[1]["from"]:
        legs[0]["direction"],legs[1]["direction"]="out","back"
    return generic_result(legs,text+"\n"+sparse)

def parse_precise(image):
    # Only interpret the known layout: clear IDA and VOLTA headings on the left
    # and a POR PESSOA / TOTAL sidebar on the right. Unknown layouts need review.
    ratio = image.width / image.height
    if 0.40 <= ratio <= 1.8:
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

def parse(image):
    precise = parse_precise(image)
    if precise:
        return precise
    return generic_read(ocr(image, 6), ocr(image, 11))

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
