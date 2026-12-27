"""Serves this folder on this computer only."""
import http.server, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Page(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


http.server.ThreadingHTTPServer(("127.0.0.1", 4330), Page).serve_forever()
