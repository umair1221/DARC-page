#!/usr/bin/env python3
"""Local preview server for the DARC website.

Python's built-in ``http.server`` ignores HTTP Range requests, so Safari refuses to play the videos and other browsers
cannot seek or loop them cleanly. This server answers Range requests with 206 Partial Content and is otherwise the
standard library server.

    python tools/serve.py                 # http://127.0.0.1:8765
    python tools/serve.py --port 8000 --bind 0.0.0.0
"""
from __future__ import annotations

import argparse
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
RANGE = re.compile(r"bytes=(\d*)-(\d*)")


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mp4": "video/mp4", ".webp": "image/webp",
                      ".svg": "image/svg+xml", ".js": "text/javascript", ".json": "application/json"}
    quiet = False

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        self._remaining = None
        header = self.headers.get("Range")
        path = self.translate_path(self.path)
        match = RANGE.fullmatch(header.strip()) if header else None
        if match is None or not os.path.isfile(path) or not (match[1] or match[2]):
            return super().send_head()
        size = os.path.getsize(path)
        if match[1]:
            start, end = int(match[1]), min(int(match[2]) if match[2] else size - 1, size - 1)
        else:
            start, end = max(size - int(match[2]), 0), size - 1
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        source = open(path, "rb")
        source.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self._remaining = end - start + 1
        return source

    def copyfile(self, source, outputfile):
        remaining, self._remaining = getattr(self, "_remaining", None), None
        if remaining is None:
            return super().copyfile(source, outputfile)
        while remaining > 0:
            chunk = source.read(min(1 << 16, remaining))
            if not chunk:
                break
            outputfile.write(chunk)
            remaining -= len(chunk)

    def log_message(self, format, *args):
        if not self.quiet:
            super().log_message(format, *args)


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Browsers drop video connections all the time when they seek or loop. That is not an error.
        import sys
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError, ConnectionAbortedError)):
            super().handle_error(request, client_address)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--quiet", action="store_true", help="Do not log every request.")
    args = parser.parse_args()
    Handler.quiet = args.quiet
    with Server((args.bind, args.port), partial(Handler, directory=str(SITE))) as server:
        print(f"DARC website on http://{'localhost' if args.bind == '127.0.0.1' else args.bind}:{args.port}/ "
              f"(serving {SITE})", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
