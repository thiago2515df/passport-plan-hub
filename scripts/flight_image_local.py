"""Local OCR for the supported split-panel flight quote layout. No network."""
import csv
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

def ocr_scale(image):
    return min(4, max(1, 2800 / image.width), 2400 / image.height)

def ocr(image, mode=11, whitelist=None, tsv=False):
    image = ImageOps.autocontrast(ImageOps.grayscale(image), cutoff=1)
    scale = ocr_scale(image)
    image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
    image = ImageOps.expand(image, border=12, fill=255)
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    cmd = ["tesseract", "stdin", "stdout", "--psm", str(mode), "-l", "eng"]
    if whitelist:
        cmd.extend(["-c", f"tessedit_char_whitelist={whitelist}"])
    if tsv:
        cmd.append("tsv")
    output = subprocess.run(cmd, input=buf.getvalue(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               env={"PATH": "/usr/bin:/bin", "OMP_THREAD_LIMIT": "1"},
                               timeout=4, check=True).stdout.decode("utf-8", "replace")
    return output if tsv else clean(output)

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
    direct = re.search(r"\bDIR[EA]TO\b", text) and not re.search(r"\bNAO\s+(?:E\s+)?DIR[EA]TO\b", text)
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

def reservation_rows(text, sparse):
    """Read dated route rows in a compact booking summary, even without flight IDs."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    header = re.compile(r"^(?:(IDA|VOLTA)\b[ ,:–-]*)?(?:SEG|TER|QUA|QUI|SEX|SAB|DOM)?[ .,]*\d{1,2}\s+[A-Z]{3}\s+20\d{2}\b")
    route = re.compile(r"\b([A-Z]{3})\s*\([^()\n]+\)\s*(?:[→➝➔>–—–-]+|\s)\s*([A-Z]{3})\s*\([^()\n]+\)")
    legs = []
    for i, line in enumerate(lines[:-1]):
        h = header.match(line)
        day = date(line) if h else None
        if not day:
            continue
        r = route.search(lines[i + 1])
        if not r or r[1] == r[2]:
            continue
        clock_row = lines[i + 2] if i + 2 < len(lines) else ""
        clocks = re.fullmatch(r"(" + TIME + r")\s+(" + TIME + r")", clock_row)
        direction = {"IDA": "out", "VOLTA": "back"}.get(h[1], "unknown")
        legs.append(generic_leg(direction, None, None, r[1], r[2],
                                clocks[1] if clocks else None, clocks[2] if clocks else None, day))
    if len(legs) == 2 and legs[0]["direction"] == legs[1]["direction"] == "unknown":
        first, second = legs
        if first["from"] == second["to"] and first["to"] == second["from"] and first["departureDate"] < second["departureDate"]:
            first["direction"], second["direction"] = "out", "back"
    # Quotation amounts must be explicitly labeled; sparse OCR often isolates TOTAL.
    return generic_result(legs, text + "\n" + sparse)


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
    if "POR PESSOA" not in costs:
        costs = ocr(crop(.74,0,.98,.47), 6)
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
        if number is None:
            wide_flight = ocr(crop(.058, max(0, top - .05), .136, min(1, bottom + .049)),
                              7, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ")
            number = only(f"{a} {b}" for a,b in re.findall(
                r"\b("+"|".join(CODES)+r")\s*[- ]?\s*(\d{2,5})\b", wide_flight))
        departures = re.findall(TIME, ocr(crop(.145,top,.205,bottom),7,"0123456789:"))
        arrivals = re.findall(TIME, ocr(crop(.343,top,.412,bottom),7,"0123456789:"))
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

# Used only for unlabeled extraction. Explicit ORIGEM/DESTINO and (IATA)
# also support codes outside this list. This isn't a validity or routing lookup.
COMMON_AIRPORTS = set((
    "BSB JPA SDU GIG CGH GRU VCP SSA FOR REC NAT MCZ AJU THE SLZ BEL MAO "
    "CWB FLN POA CNF PLU BPS GYN PMW BVB RBR PVH CGB CGR VIX IOS ILH "
    "NVT JOI CXJ IGU LDB MGF UDI RAO SJP JTC PPB XAP PET LEC FEN "
    "JDO PNZ IMP MAB STM SJP ARU JJD LIS OPO MAD BCN CDG ORY LHR LGW "
    "FCO MXP FRA AMS MIA MCO JFK EWR BOS LAX SFO EZE AEP SCL MVD "
    "BOG LIM PTY CUN MEX YYZ DOH DXB IST"
).upper().split())
FLIGHT_MARKER = r"(?<![A-Z0-9])(" + "|".join(CODES) + r")\s*[- ]?\s*(\d{2,5})\b"
SECTION_HEADING = re.compile(r"^(?:(?:VOO|TRECHO|VIAGEM)\s+(?:DE\s+)?)?(IDA|VOLTA)\b")
TRAVEL_EVIDENCE = re.compile(
    r"\b(?:LATAM(?:\s*PASS)?|GOL|AZUL|TAP|AVIANCA|VOO|EMBARQUE|DECOLAGEM|"
    r"DESEMBARQUE|AEROPORTO|DIRETO|SEM ESCALAS?|CONEXAO|PARADAS?)\b")
DURATION_FIELD = r"\b\d{1,2}\s*H(?:\s*[0-5]\d(?:\s*MIN)?)?\b"
FULL_DATE = r"\b(?:20\d{2}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]20\d{2})\b"


def visible_date(value):
    dates = {d for d in [date(value)] if d}
    for token in re.findall(FULL_DATE, value):
        bits = re.split("[/-]", token)
        y, m, d = bits if len(bits[0]) == 4 else bits[::-1]
        try:
            dates.add(dt.date(int(y), int(m), int(d)).isoformat())
        except ValueError:
            pass
    return only(dates)


def text_fields(text):
    """Independently recover explicitly labeled fields without guessing a template."""
    def endpoint(label):
        return only(re.findall(r"(?m)^\s*(?:" + label + r")\s*[:–-]?\s*([A-Z]{3})\b", text))
    def clock(label):
        return only(re.findall(r"(?m)^\s*(?:" + label + r")\s*[:–-]?\s*(" + TIME + r")", text))
    # Search placeholders, prior-import notices and example numbers are
    # browser UI, not evidence printed on a flight card.
    flight_lines = [line for line in text.splitlines()
                    if not re.search(r"\b(?:EX\s*[.:]|EXEMPLO\b|ADICIONAR\s*POR\s*IMAGEM\b)|AEROPORTO,\s*CIDADE,\s*COMPANHIA", line)]
    number = only(f"{code} {digits}" for code, digits in re.findall(FLIGHT_MARKER, "\n".join(flight_lines)))
    separate_duration = only(re.findall(r"(?m)^\s*(" + DURATION_FIELD + r")\s*$", text))
    printed_duration = only(re.findall(r"\b(?:DURACAO|TEMPO DE VOO)\s*[:–-]?\s*(" + DURATION_FIELD + ")", text))
    status = printed_status(text)
    if not status and re.search(r"\bSEM ESCALAS?\b", text) and not re.search(r"\bCOM (?:ESCALA|CONEXAO)", text):
        status = "Direto"
    if not status and re.search(r"\b(?:COM CONEXAO|1 CONEXAO)\b", text) and not re.search(r"\bDIR[EA]TO\b", text):
        status = "Com conexão"
    return {"from": endpoint("ORIGEM|FROM(?=\\s*:)"), "to": endpoint("DESTINO|TO(?=\\s*:)"),
            "departure": clock("SAIDA|PARTIDA|EMBARQUE|DECOLAGEM|DEPARTURE"),
            "arrival": clock("CHEGADA|DESEMBARQUE|POUSO|ARRIVAL"), "flightNumber": number,
            "duration": hours_field(printed_duration or separate_duration or ""), "stops": status}


def read_words(tsv):
    result = []
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        label = clean(row.get("text") or "").strip("()[] ,;|")
        if label and float(row["conf"]) >= 25:
            x, y, w, h = (int(row[k]) for k in ("left", "top", "width", "height"))
            result.append((label, x + w / 2, y + h / 2, w, h))
    return result


def pair_columns(words):
    """Read left/right flight columns by nearest airport and clock positions."""
    airports = [w for w in words if w[0] in COMMON_AIRPORTS]
    times = [w for w in words if re.fullmatch(TIME, w[0])]
    if len({w[0] for w in airports}) != 2:
        return None
    # Repeated instances (for example a route heading) may duplicate a code.
    # Only accept airport pairs aligned horizontally, or two distinct
    # vertical endpoint rows each matched to a nearby clock.
    candidates = {}
    for left in airports:
        for right in airports:
            if left[0] == right[0]:
                continue
            h = max(left[4], right[4], 1)
            dx, dy = right[1] - left[1], right[2] - left[2]
            horizontal = dx >= 4*h and abs(dy) <= 1.1*h
            vertical = 1.5*h <= dy <= 15*h and abs(dx) <= 2*h
            if not (horizontal or vertical):
                continue
            def nearest(airport):
                options = []
                for clock in times:
                    xx, yy = abs(clock[1]-airport[1]), abs(clock[2]-airport[2])
                    if horizontal and xx <= max(2.4*h, clock[3]*.7) and yy <= 5*h:
                        options.append((xx*1.5+yy, clock[0]))
                    if vertical and xx <= 12*h and yy <= min(1.5*h, dy*.4):
                        options.append((yy*4+xx, clock[0]))
                if not options:
                    return None
                options.sort()
                if any(t != options[0][1] and score <= options[0][0] + h*.4 for score,t in options[1:]):
                    return None
                return options[0][1]
            dep, arr = nearest(left), nearest(right)
            if vertical and not (dep and arr):
                continue
            # An aligned airport-only pair is useful only if no competing
            # orientation exists and some explicit context was seen upstream.
            key = (left[0], right[0])
            candidates.setdefault(key, []).append((dep,arr))
    if len(candidates) != 1:
        return None
    (a,b), pairs = next(iter(candidates.items()))
    return {"from":a, "to":b, "departure":only(d for d,_ in pairs if d),
            "arrival":only(d for _,d in pairs if d)}


def flexible_read(text, words=()):
    # Assign OCR boxes to visible IDA/VOLTA regions only when the two textual
    # and visual heading sequences agree; don't move fields between legs.
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    chunks = []
    for line in lines:
        heading = SECTION_HEADING.match(line)
        if heading:
            chunks.append(("out" if heading[1]=="IDA" else "back", [line]))
        elif chunks:
            chunks[-1][1].append(line)
    headings = sorted((w for w in words if w[0] in {"IDA","VOLTA"}), key=lambda w:w[2])
    if not chunks:
        sections = [("unknown", lines, words)]
    elif len(chunks)==len(headings) and all((d=="out")== (h[0]=="IDA") for (d,_),h in zip(chunks,headings)):
        sections = [(d, ls, [w for w in words if w[2] >= headings[i][2] and
                     (i+1==len(headings) or w[2]<headings[i+1][2])])
                    for i,(d,ls) in enumerate(chunks)]
    elif len(chunks)==1:
        d,ls = chunks[0]
        sections = [(d, ls, words if len(headings)<=1 else [])]
    else:
        sections = [(d,ls,[]) for d,ls in chunks]

    flights = []
    for direction, section, positions in sections:
        body = "\n".join(section)
        fields = text_fields(body)
        evidence = bool(TRAVEL_EVIDENCE.search(text) or fields["flightNumber"])
        if not evidence and not (fields["from"] and fields["to"]):
            continue
        # A bare label such as DE or PARA is accepted only with corroboration.
        geometry = pair_columns(positions) or {}
        for key,val in geometry.items():
            if not fields[key]:
                fields[key] = val
        if fields["from"] and fields["from"] == fields["to"]:
            fields["to"] = None
        if fields["duration"] is None:
            # Let a uniquely identified printed "2h40" fill duration; do not
            # compute it from clocks that may be in different time zones.
            duration = only(re.findall(DURATION_FIELD, body))
            fields["duration"] = hours_field(duration or "")
        if not (fields["flightNumber"] or fields["departure"] or fields["arrival"] or
                fields["from"] or fields["to"]):
            continue
        dates = (visible_date(section[0]) if direction != "unknown" and section else None)
        departure_date = dates or visible_date(only(re.findall(r"(?m)^\s*(?:DATA DA (?:IDA|VOLTA|PARTIDA|SAIDA)|DATA DO VOO|PARTIDA|SAIDA)[^\n]*", body)) or "")
        flights.append(generic_leg(direction, None, fields["flightNumber"], fields["from"], fields["to"],
                                    fields["departure"], fields["arrival"], departure_date,
                                    duration=fields["duration"], stops=fields["stops"]))
    return generic_result(flights,text)


def operator_card_read(image, words):
    """Read one compact card per visible, dated route header using coordinates.

    Operator cards put route/date above the clocks. Their duration is another
    clock centered on the row, and "+1" is a count, not part of a flight ID.
    A fare beside its category is not the total for a party or for a round trip.
    """
    heads = sorted((w for w in words if w[0] in ("IDA", "VOLTA")), key=lambda w:w[2])
    if not 1 <= len(heads) <= 2 or len({w[0] for w in heads}) != len(heads):
        return None
    scale = ocr_scale(image)
    legs = []
    for i, heading in enumerate(heads):
        _, hx, hy, _, hh = heading
        end = heads[i+1][2] if i+1 < len(heads) else float("inf")
        region = [w for w in words if hy - hh <= w[2] < end]
        airports = sorted((w for w in region if w[0] in COMMON_AIRPORTS
                           and w[1] > hx and abs(w[2]-hy) <= hh * .8), key=lambda w:w[1])
        if len(airports) != 2 or airports[0][0] == airports[1][0]:
            continue
        left, right = airports
        date_tokens = sorted((w for w in region if w[1] < left[1] - left[3] / 2
                              and hh * .8 < w[2] - hy < hh * 3.4), key=lambda w:w[1])
        day = visible_date(" ".join(w[0] for w in date_tokens))
        if not day:
            continue
        clocks = [w for w in region if re.fullmatch(TIME, w[0]) and
                  3*hh < w[2]-hy < 18*hh and abs(w[1]-left[1]) < 4*hh]
        pairs = [(a,b) for a in clocks for b in region if re.fullmatch(TIME,b[0])
                 and 8*hh < b[1]-a[1] < 38*hh and abs(a[2]-b[2]) <= .55*hh]
        if len(pairs) != 1:
            continue
        dep, arr = pairs[0]
        mid = (dep[1]+arr[1])/2
        center = [w for w in region if dep[1] < w[1] < arr[1]
                  and .6*hh < dep[2]-w[2] < 3*hh]
        status = printed_status(" ".join(w[0] for w in sorted(center, key=lambda w:w[1])))
        durations = [w[0] for w in region if re.fullmatch(TIME,w[0]) and
                     abs(w[1]-mid) <= (arr[1]-dep[1])*.24 and .65*hh < w[2]-dep[2] < 2.6*hh]
        duration = itinerary_time(only(durations) or "")
        # Crop the physical flight-number field to keep nearby UI examples and
        # the trailing "+1" out of the full-page OCR's alphanumeric guesses.
        edge = dep[1] - dep[3]/2
        if edge <= 3*hh:
            continue
        box = (max(0, round((edge - 12*hh - 12)/scale)),
               max(0, round((dep[2] - 1.55*hh - 12)/scale)),
               min(image.width, round((edge - .28*hh - 12)/scale)),
               min(image.height, round((dep[2] + 1.45*hh - 12)/scale)))
        if box[0] >= box[2] or box[1] >= box[3]:
            continue
        crop = image.crop(box)
        try:
            # A second narrow view excludes the badge if it interferes with
            # segmentation. Conflicting correctly formatted reads stay blank.
            alt_left = max(0, round((edge - 9.65*hh - 12)/scale))
            narrow = image.crop((min(alt_left,box[2]-1),box[1],box[2],box[3]))
            printed = []
            for crop_view in (crop, narrow):
                line = ocr(crop_view, 7).strip()
                # Require a separator before any expanded-route badge; an
                # OCR-fused 5–6 digit run isn't a flight identifier here.
                for prefix,num in re.findall(r"(?<![A-Z0-9])(G3)\s*[-– ]\s*(\d{3,4})(?=\s*(?:\+\s*\d?|$))",line):
                    printed.append(f"{prefix} {num}")
            number = only(printed)
        except (subprocess.SubprocessError, OSError):
            number = None
        if not number:
            continue
        label_words = [w for w in region if w[1] > arr[1] and
                       abs(w[2]-dep[2]) < 3*hh and w[2] < dep[2]]
        has_fare_label = any(w[0] == "OPERADORA" for w in label_words)
        prices = []
        if has_fare_label:
            for currency in region:
                if currency[0] not in ("BRL", "R$") or currency[1] <= arr[1] or abs(currency[2]-dep[2]) > 2.5*hh:
                    continue
                amounts = [w[0] for w in region if 0 < w[1]-currency[1] < 6*hh
                           and abs(w[2]-currency[2]) <= .55*hh
                           and re.fullmatch(r"(?:\d{1,7}|\d{1,3}(?:\.\d{3})+),\d{2}|\d{1,7}\.\d{2}",w[0])]
                for value in amounts:
                    prices.append(float(value.replace(".","").replace(",",".") if "," in value else value))
        leg = generic_leg("out" if heading[0]=="IDA" else "back", "GOL Linhas Aéreas",
                          number, left[0], right[0], dep[0], arr[0], day,
                          duration=duration, stops=status)
        leg["farePrice"] = only(prices)
        if any(w[0] in ("ECONOMICA", "ECONÔMICA") for w in region if w[1] > arr[1]):
            leg["travelClass"] = "Econômica"
        if has_fare_label and any(w[0] == "LIGHT" for w in label_words):
            leg["fareCategory"] = "Light"
        legs.append(leg)
    if not legs or len(legs) != len(heads):
        return None
    return {"legs":legs,"totalPrice":None,"perPersonPrice":None,
            "currency":"BRL" if any(l["farePrice"] is not None for l in legs) else None,
            "confidence":.65,"notes":["Confira o itinerário e a tarifa do cartão; não é o total da viagem. Detalhes de trechos não visíveis não foram preenchidos."]}


def reconcile(primary, extra):
    """Fill holes only when the same flight is identified, never overwrite."""
    if not primary or not extra:
        return primary or extra
    for a in primary["legs"]:
        compatible = []
        for b in extra["legs"]:
            if a["direction"] != b["direction"] and "unknown" not in (a["direction"],b["direction"]):
                continue
            keys = ("from","to","departure","arrival","flightNumber")
            if any(a[k] and b[k] and a[k]!=b[k] for k in keys):
                continue
            same_route = a["from"] and a["to"] and a["from"]==b["from"] and a["to"]==b["to"]
            same_number = a["flightNumber"] and a["flightNumber"]==b["flightNumber"]
            same_labeled_clocks = (a["direction"] == b["direction"] != "unknown" and
                                   all(a[k] and a[k]==b[k] for k in ("departure","arrival")))
            if same_route or same_number or same_labeled_clocks:
                compatible.append(b)
        if len(compatible)==1:
            b=compatible[0]
            for key in ("from","to","departure","arrival","flightNumber","departureDate","duration","stops"):
                a[key] = a[key] or b[key]
    directions = {a["direction"] for a in primary["legs"]}
    if directions in ({"out"}, {"back"}):
        counterpart = "back" if "out" in directions else "out"
        for b in extra["legs"]:
            # Never manufacture a return from an unlabeled card or clocks alone.
            if b["direction"] == counterpart and b["from"] and b["to"] and (b["departure"] or b["flightNumber"]):
                same_existing = any(
                    (b["from"], b["to"], b["departure"]) == (a["from"], a["to"], a["departure"])
                    for a in primary["legs"]
                )
                if not same_existing and len(primary["legs"]) < 4:
                    primary["legs"].append(b)
    for key in ("totalPrice","perPersonPrice","currency"):
        if primary[key] is None:
            primary[key] = extra[key]
    return primary


def read_gol_badge(crop):
    # Color locates the badge, never establishes the airline by itself.
    rgb = crop.convert("RGB")
    if rgb.width * rgb.height > 36_000:
        return False
    pixels = iter(rgb.tobytes())
    mask = Image.new("L", rgb.size)
    mask.putdata([255 if r > 185 and 35 < g < 180 and b < 95 and r > g + 45 else 0
                  for r, g, b in zip(pixels, pixels, pixels)])
    bounds = mask.getbbox()
    if not bounds:
        return False
    x, y, right, bottom = bounds
    w, h = right - x, bottom - y
    if min(w, h) < 12 or not .8 <= w / h <= 1.2:
        return False
    if not .40 <= mask.crop(bounds).histogram()[255] / (w * h) <= .85:
        return False
    word = rgb.crop((x + round(w * .075), y + round(h * .296),
                     right - round(w * .04), y + round(h * .704)))
    word = ImageOps.invert(word.convert("L")).resize((161, 77), Image.Resampling.LANCZOS)
    return ocr(word, 7).strip() == "GOL" or ocr(word, 8).strip() == "GOL"


def enrich_reservation_airline(image, result, words):
    scale = ocr_scale(image)
    def has_code(word, code):
        return re.match(re.escape(code) + r"(?:$|\()", word[0]) is not None
    for leg in result["legs"][:2]:
        if leg["airline"] or not leg["from"] or not leg["to"]:
            continue
        pairs = [(a, b) for a in words if has_code(a, leg["from"])
                 for b in words if has_code(b, leg["to"])
                 and b[1] > a[1] + a[3] and abs(b[2] - a[2]) <= max(a[4], b[4]) * .65]
        if len(pairs) != 1:
            continue
        a, _ = pairs[0]
        x = (a[1] - a[3] / 2 - 12) / scale
        y = (a[2] - 12) / scale
        h = max(1, a[4] / scale)
        region = (max(0, int(x - 9 * h)), max(0, int(y - 2 * h)),
                  min(image.width, int(x - h)), min(image.height, int(y + 2.3 * h)))
        if region[0] < region[2] and region[1] < region[3] and read_gol_badge(image.crop(region)):
            leg["airline"] = "GOL Linhas Aéreas"
    return result


def parse(image):
    try:
        precise = parse_precise(image)
    except (subprocess.SubprocessError,OSError):
        precise = None
    if precise:
        return precise
    def attempt(mode, tsv=False):
        try:
            return ocr(image, mode, tsv=tsv)
        except (subprocess.SubprocessError,OSError):
            return ""
    block, sparse = attempt(6), attempt(11)
    if re.search(r"\bLEITURA\s*LOCAL\s+CONCLUIDA\b", block+"\n"+sparse):
        return None
    # First use the distinct compact-operator geometry only when its route
    # heading and carrier evidence are visible. Other templates stay on the
    # existing LATAM/Azul/reservation readers.
    positions = None
    if (re.search(r"(?m)^\s*(?:=\s*)?(IDA|VOLTA)\b",block+"\n"+sparse)
            and re.search(r"\b(?:OPERADORA|PARADAS?)\b",block+"\n"+sparse)
            and re.search(r"\b(?:G3|63)\s*-",block+"\n"+sparse)):
        positions = read_words(attempt(11, tsv=True))
        compact = operator_card_read(image,positions)
        if compact:
            return compact
    primary = generic_read(block,sparse) or generic_read(sparse)
    if not primary:
        primary = reservation_rows(block,sparse)
        if primary:
            try:
                enrich_reservation_airline(image, primary, read_words(attempt(6, tsv=True)))
            except (subprocess.SubprocessError, OSError):
                pass  # A logo failure must not discard the itinerary.
    extra = flexible_read(block)
    if primary and all(l["from"] and l["to"] and l["departure"] and l["arrival"] for l in primary["legs"]):
        return reconcile(primary,extra)
    # TSV uses a different, sparse pass and keeps physical positions that plain
    # OCR discards in cards spread across the screen. Do not spend this pass
    # on known complete layouts.
    positions = positions if positions is not None else read_words(attempt(11, tsv=True))
    return reconcile(primary, flexible_read(block,positions) or extra or flexible_read(sparse))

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
