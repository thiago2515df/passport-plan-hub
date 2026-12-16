"""Internal loopback-only test. No Supabase, CRM or production credentials."""
import argparse, base64, getpass, hmac, http.client, json, mimetypes, secrets, sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re, sys
from urllib.parse import urlsplit

DIST = Path(__file__).resolve().parent / "dist"
TABLE = "bunny_pilot_proposals_v1"
DDL = f"CREATE TABLE IF NOT EXISTS {TABLE} (code TEXT PRIMARY KEY, payload TEXT NOT NULL)"
FIXTURE = {
    "s": {"destino": "Pirenópolis", "checkin": "2027-01-23", "checkout": "2027-01-25",
          "hospedes": "2 adultos", "rav": 0, "cliente": "Demonstração", "adults": 2, "rooms": 1},
    "hotels": [{"id": "bunny-piloto-hotel", "name": "Hotel demonstração",
               "address": "Endereço fictício", "stars": 3, "nightly": 250, "total": 500,
               "room": "Quarto duplo", "image": "/pilot-hotel.svg", "x": 0, "y": 0}],
}
PAYLOAD = base64.b64encode(json.dumps(FIXTURE, ensure_ascii=False).encode()).decode()
SVG = b'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500"><rect width="900" height="500" fill="#2541a1"/><text x="450" y="265" text-anchor="middle" fill="white" font-family="sans-serif" font-size="42">Hotel de teste</text></svg>'

class Bunny:
    def __init__(self, host, token):
        self.host = host
        self.token = token
        self.version = next((v for v in ("v3", "v2") if self.send(v, "SELECT 1", (), negotiate=True) == [('1',)]), None)
        if not self.version:
            raise RuntimeError("Conexão não confirmada.")

    def send(self, version, sql, args, negotiate=False):
        req = {"requests": [{"type": "execute", "stmt": {"sql": sql, "want_rows": True,
              "args": [{"type": "text", "value": val} for val in args]}}, {"type": "close"}]}
        conn = http.client.HTTPSConnection(self.host, timeout=15)
        try:
            conn.request("POST", f"/{version}/pipeline", json.dumps(req), {
                "Content-Type": "application/json", "Authorization": "Bearer " + self.token})
            res = conn.getresponse()
            if negotiate and res.status == 404:
                return None
            if res.status != 200:
                raise RuntimeError(f"A Bunny respondeu HTTP {res.status}.")
            first = json.loads(res.read(1000000))["results"][0]
            if first.get("type") != "ok":
                raise RuntimeError("A Bunny recusou a consulta. Confira as permissões do token do piloto.")
            return [tuple(str(c["value"]) for c in row) for row in first["response"]["result"]["rows"]]
        finally:
            conn.close()

    def execute(self, sql, args=()):
        return self.send(self.version, sql, args)

class Local:
    def __init__(self, path):
        self.path = path

    def execute(self, sql, args=()):
        with sqlite3.connect(self.path) as conn:
            return conn.execute(sql, args).fetchall()

def build_handler(db, key, port):
    origin = f"http://127.0.0.1:{port}"
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args): pass

        def send(self, status, data, mime="application/json"):
            if not isinstance(data, bytes):
                data = json.dumps(data).encode()
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Robots-Tag", "noindex, nofollow")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
            self.end_headers()
            self.wfile.write(data)

        def guard(self):
            if self.headers.get("Host") != f"127.0.0.1:{port}":
                self.send(403, {"error": "Host inválido."})
                return False
            return True

        def do_GET(self):
            if not self.guard(): return
            code = re.fullmatch(r"/api/proposals/([0-9a-f]{24})", self.path)
            if code:
                try:
                    rows = db.execute(f"SELECT payload FROM {TABLE} WHERE code = ?", (code[1],))
                    return self.send(200, {"payload": rows[0][0]}) if rows else self.send(404, {})
                except Exception:
                    return self.send(502, {"error": "Leitura indisponível."})
            if self.path == "/pilot-hotel.svg":
                return self.send(200, SVG, "image/svg+xml")
            if self.path == "/" or re.fullmatch(r"/p/[0-9a-f]{24}", self.path):
                file = DIST / "index.html"
            elif re.fullmatch(r"/assets/[A-Za-z0-9._-]+", self.path):
                file = DIST / self.path.lstrip("/")
            else:
                return self.send(404, {})
            if not file.is_file(): return self.send(404, {})
            return self.send(200, file.read_bytes(), mimetypes.guess_type(file)[0] or "application/octet-stream")

        def do_POST(self):
            if not self.guard(): return
            if self.path != "/api/proposals": return self.send(404, {})
            supplied = self.headers.get("X-Pilot-Key", "").encode()
            if self.headers.get("Origin") != origin or not hmac.compare_digest(supplied, key.encode()):
                return self.send(403, {})
            try:
                code = secrets.token_hex(12)
                db.execute(DDL)
                db.execute(f"INSERT INTO {TABLE} (code, payload) VALUES (?, ?)", (code, PAYLOAD))
                return self.send(201, {"code": code})
            except Exception:
                return self.send(502, {"error": "Gravação indisponível no banco de teste."})
    return Handler

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=3817)
    parser.add_argument("--local", type=Path, help="SQLite local para testar sem Bunny.")
    args = parser.parse_args()
    if not (DIST / "index.html").is_file():
        sys.exit("Compile a interface do piloto primeiro.")
    if args.local:
        db = Local(args.local)
    else:
        if not sys.stdin.isatty() or not sys.stderr.isatty():
            sys.exit("Abra um terminal interativo para informar o token sem exibi-lo.")
        url = urlsplit(input("URL do banco de TESTE sistema-proposta: ").strip())
        host = url.hostname or ""
        if (url.scheme not in ("https", "libsql") or
            not re.fullmatch(r"[a-z0-9]{26}-sistema-proposta\.lite\.bunnydb\.net", host) or
            url.netloc.lower() != host or url.path not in ("", "/") or url.query or url.fragment):
            sys.exit("Use a URL de conexão do banco de TESTE sistema-proposta.")
        token = getpass.getpass("Token com gravação apenas no banco de TESTE (não aparece): ").strip()
        if not re.fullmatch(r"[A-Za-z0-9._~-]+", token):
            sys.exit("Token ausente ou inválido.")
        try:
            db = Bunny(host, token)
        except Exception as e:
            sys.exit("Conexão não confirmada: " + (str(e) if type(e) is RuntimeError else type(e).__name__))
    key = secrets.token_urlsafe(24)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), build_handler(db, key, args.port))
    print(f"Piloto interno em http://127.0.0.1:{args.port}\nSenha temporária do piloto: {key}", flush=True)
    print("Ctrl+C encerra o piloto. Nenhum serviço em produção é alterado.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__ == "__main__":
    main()
