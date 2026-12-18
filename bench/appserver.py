"""Serves app/index.html at / with an optional bug switched on.

The bug is a field of the server, so the scorer can switch it between test runs
without restarting anything. Tests never see it: they open / as usual.
"""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "app" / "index.html"


class AppServer(ThreadingHTTPServer):
    daemon_threads = True
    bug = ""

    def page(self):
        html = APP.read_text(encoding="utf-8")
        return html.replace("<!--BUG-->", f"<script>window.BUG = {json.dumps(self.bug)};</script>")


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if path not in ("/", "/index.html"):
            self.send_error(404)
            return
        body = self.server.page().encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def start(port=8765):
    server = AppServer(("127.0.0.1", port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server
