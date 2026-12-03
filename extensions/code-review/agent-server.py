#!/usr/bin/env python3
"""Helper of the Code Review extension, on 127.0.0.1 only.

Keeps the reviewer agent's profile in a Markdown file outside the extension's folder (Octopus reloads the page
when a file of the folder changes) and opens it in a Markdown editor of the Mac. The file is
$OCTOPUS_HOME/code-review/code-reviewer.md, or one the page points it to (a project's documentation folder, to
edit it in Octopus's Documentation tab).

  GET  /agent            {app, path, home, custom, text, mtime, isDefault, editors: [{id, name}]}
  PUT  /agent            {text} -> {mtime}
  POST /agent/reset      the default profile again -> GET's answer
  POST /agent/location   {path: "/abs/file.md" | null} the file to use from now on (null: the one in OCTOPUS_HOME);
                         the profile's text goes with it -> GET's answer
  POST /agent/open       {editor: id | "default"} opens the file in it
  POST /agent/reveal     shows the file in Finder
"""
import json
import os
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("OCTOPUS_HOME") or (Path.home() / ".octopus"))
DIR = HOME / "code-review"
HOME_AGENT = DIR / "code-reviewer.md"
CONFIG = DIR / "config.json"
DEFAULT = HERE / "agents" / "code-reviewer.md"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 39217
APP = "code-review"  # the page checks it: another program on the port is not this helper

# Markdown editors offered when installed.
EDITORS = [("mido", "Mido"), ("typora", "Typora"), ("obsidian", "Obsidian"), ("vscode", "Visual Studio Code"), ("zed", "Zed")]


def app_installed(name):
    return any((Path(base) / f"{name}.app").exists() for base in ("/Applications", str(Path.home() / "Applications")))


def default_text():
    return DEFAULT.read_text(encoding="utf-8")


def configured():
    try:
        p = Path(json.loads(CONFIG.read_text(encoding="utf-8"))["path"])
        return p if p.is_absolute() and p.suffix == ".md" else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def agent():
    """The profile's file. A custom one deleted or moved since: back to the one in OCTOPUS_HOME."""
    p = configured()
    if p and p.exists():
        return p
    if p:
        CONFIG.unlink(missing_ok=True)
    if not HOME_AGENT.exists():
        write(HOME_AGENT, default_text())
    return HOME_AGENT


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".code-reviewer.", suffix=".md")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def info():
    p = agent()
    text = p.read_text(encoding="utf-8")
    return {
        "app": APP,
        "path": str(p),
        "home": str(HOME_AGENT),
        "custom": p != HOME_AGENT,
        "text": text,
        "mtime": p.stat().st_mtime,
        "isDefault": text == default_text(),
        "editors": [{"id": i, "name": n} for i, n in EDITORS if app_installed(n)],
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n) if n else b""
        try:
            return json.loads(raw or b"{}")
        except ValueError:
            return {}

    def do_GET(self):
        if self.path == "/agent":
            return self.send(200, info())
        if self.path == "/health":
            return self.send(200, {"ok": True, "app": APP})
        self.send(404, {"error": "not found"})

    def do_PUT(self):
        if self.path != "/agent":
            return self.send(404, {"error": "not found"})
        text = self.body().get("text")
        if not isinstance(text, str):
            return self.send(400, {"error": "text missing"})
        p = agent()
        write(p, text)
        self.send(200, {"mtime": p.stat().st_mtime})

    def do_POST(self):
        if self.path == "/agent/reset":
            write(agent(), default_text())
            return self.send(200, info())
        if self.path == "/agent/location":
            text = agent().read_text(encoding="utf-8")
            target = self.body().get("path")
            if target is None:
                CONFIG.unlink(missing_ok=True)
                write(HOME_AGENT, text)
                return self.send(200, info())
            p = Path(str(target))
            if not p.is_absolute() or p.suffix != ".md":
                return self.send(400, {"error": "an absolute path to a .md file"})
            if not p.exists():
                write(p, text)
            DIR.mkdir(parents=True, exist_ok=True)
            CONFIG.write_text(json.dumps({"path": str(p)}), encoding="utf-8")
            return self.send(200, info())
        if self.path == "/agent/open":
            editor = self.body().get("editor", "default")
            names = dict(EDITORS)
            if editor == "default":
                cmd = ["open", str(agent())]
            elif editor in names and app_installed(names[editor]):
                cmd = ["open", "-a", names[editor], str(agent())]
            else:
                return self.send(400, {"error": f"{editor} isn't installed"})
            r = subprocess.run(cmd, capture_output=True, text=True)
            return self.send(200 if r.returncode == 0 else 500, {"ok": r.returncode == 0, "error": r.stderr.strip()})
        if self.path == "/agent/reveal":
            subprocess.run(["open", "-R", str(agent())])
            return self.send(200, {"ok": True})
        self.send(404, {"error": "not found"})


if __name__ == "__main__":
    DIR.mkdir(parents=True, exist_ok=True)
    agent()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError as e:
        sys.exit(f"Port {PORT} is taken by another program ({e}).")
    server.serve_forever()
