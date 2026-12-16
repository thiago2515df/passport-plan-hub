"""Install the initial schema only in an empty Bunny Database named propostas-novo."""
import getpass
import http.client
import json
import re
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlsplit

NAMES = {
    "user", "session", "account", "verification", "rateLimit", "proposal_staff",
    "bunny_proposals", "proposal_versions", "proposal_publications",
    "proposal_acceptances", "proposal_private_files", "proposal_workspace_settings",
    "seller_proposal_permissions", "seller_proposal_commissions", "proposal_audit_events",
}
ROOT = Path(__file__).resolve().parent

def statements():
    out = []
    for name in ("001-init.sql", "002-proposal-workflow.sql"):
        pending = ""
        for line in (ROOT / "migrations" / name).read_text().splitlines():
            if not pending and (not line.strip() or line.lstrip().startswith("--")):
                continue
            pending += line + "\n"
            if sqlite3.complete_statement(pending):
                if not re.match(r"CREATE (TABLE|(?:UNIQUE )?INDEX) IF NOT EXISTS ", pending):
                    raise ValueError("Migração não reconhecida.")
                out.append(pending.strip())
                pending = ""
        if pending.strip():
            raise ValueError("Migração incompleta.")
    return out

def make_batch(sql):
    steps = [{"stmt": {"sql": "BEGIN IMMEDIATE", "want_rows": False}}]
    for statement in [*sql, "COMMIT"]:
        steps.append({"condition": {"type": "ok", "step": len(steps) - 1},
                      "stmt": {"sql": statement, "want_rows": False}})
    steps.append({"condition": {"type": "not", "cond": {"type": "ok", "step": len(steps) - 1}},
                  "stmt": {"sql": "ROLLBACK", "want_rows": False}})
    return {"type": "batch", "batch": {"steps": steps}}

class Bunny:
    def __init__(self, host, token):
        self.host, self.token, self.version = host, token, "v3"

    def call(self, req, negotiate=False):
        for version in ("v3", "v2") if negotiate else (self.version,):
            conn = http.client.HTTPSConnection(self.host, timeout=30)
            try:
                body = json.dumps({"requests": [req, {"type": "close"}]})
                conn.request("POST", f"/{version}/pipeline", body,
                             {"Content-Type": "application/json", "Authorization": "Bearer " + self.token})
                response = conn.getresponse()
                if negotiate and version == "v3" and response.status == 404:
                    continue
                if response.status != 200:
                    raise RuntimeError(f"A Bunny respondeu HTTP {response.status}.")
                first = json.loads(response.read(262144))["results"][0]
                if first["type"] != "ok":
                    raise RuntimeError("A Bunny recusou a consulta. Confira o acesso ao banco novo.")
                self.version = version
                return first["response"]["result"]
            finally:
                conn.close()
        raise RuntimeError("A consulta não retornou resposta.")

    def tables(self, negotiate=False):
        result = self.call({"type": "execute", "stmt": {
            "sql": "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
            "want_rows": True}}, negotiate=negotiate)
        return {row[0]["value"] for row in result["rows"]}

def main():
    sql = statements()
    if not sys.stdin.isatty() or not sys.stderr.isatty():
        sys.exit("Use o terminal interativo da VPS.")
    url = urlsplit(input("URL do banco novo 'propostas-novo': ").strip())
    host = url.hostname or ""
    if (url.scheme not in ("libsql", "https") or url.netloc.lower() != host or
            not re.fullmatch(r"[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net", host) or
            url.path not in ("", "/") or url.query or url.fragment):
        sys.exit("Endereço não aceito. Use só a URL do banco novo propostas-novo.")
    token = getpass.getpass("Token de gravação só desse banco (fica invisível): ").strip()
    if not re.fullmatch(r"[A-Za-z0-9._~-]+", token):
        sys.exit("Token ausente ou em formato inesperado.")
    bunny = Bunny(host, token)
    try:
        previous = bunny.tables(negotiate=True)
        if previous == NAMES:
            print(f"O banco já tem as {len(NAMES)} tabelas esperadas. Nada foi alterado.")
            return
        if previous:
            sys.exit("O banco não está vazio. Nenhuma alteração foi enviada.")
        result = bunny.call(make_batch(sql))
        outcomes = result["step_results"]
        errors = result["step_errors"]
        if len(outcomes) != len(sql) + 3 or any(bad is not None for bad in errors) or outcomes[-2] is None:
            sys.exit("O lote não confirmou a criação. Nenhum registro de cliente foi enviado. Confira o painel antes de repetir.")
        found = bunny.tables()
        if found != NAMES:
            sys.exit("A confirmação das tabelas ficou inconclusiva. Confira o painel antes de repetir.")
        print(f"Bunny: {len(found)} tabelas confirmadas no banco propostas-novo. Nenhum dado de cliente foi importado.")
    except RuntimeError as exc:
        sys.exit(str(exc))
    except Exception as exc:
        sys.exit("Resultado inconclusivo (" + type(exc).__name__ + "). Confira o painel do banco antes de repetir.")

if __name__ == "__main__":
    main()
