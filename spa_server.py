"""Serveur HTTP local avec fallback SPA vers index.html.

Usage:
    python spa_server.py --port 3000
"""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


FRONTEND_DIR = Path(__file__).resolve().parent


class SPARequestHandler(SimpleHTTPRequestHandler):
    """Sert les fichiers statiques et fallback sur index.html pour les routes SPA."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def send_head(self):
        requested_path = Path(self.translate_path(self.path))

        # Si le fichier existe réellement (assets, js, css, etc.), on le sert normalement.
        if requested_path.exists() and requested_path.is_file():
            return super().send_head()

        # Sinon fallback SPA: renvoyer index.html pour gérer la route côté client.
        self.path = "/index.html"
        return super().send_head()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serveur local frontend avec fallback SPA")
    parser.add_argument("--port", type=int, default=8000, help="Port HTTP (default: 3000)")
    args = parser.parse_args()

    server = ThreadingHTTPServer(("127.0.0.1", args.port), SPARequestHandler)
    print(f"[spa_server] Serving {FRONTEND_DIR} on http://127.0.0.1:{args.port}")
    print("[spa_server] SPA fallback enabled: unknown paths -> /index.html")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
