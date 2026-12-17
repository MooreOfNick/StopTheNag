"""Serve the Safari fixture on the simulator's loopback and run xcodebuild."""
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from threading import Thread
from urllib.parse import urlsplit


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/":
            content_type = "text/html"
            body = Path(__file__).with_name("index.html").read_bytes()
        elif path in ("/jquery.smartbanner.min.js", "/images/br.app.link/promo.js"):
            content_type = "application/javascript"
            body = (b"window.bannerScript = true;" if path == "/jquery.smartbanner.min.js"
                    else b"window.ordinaryScript = true;")
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        # xcodebuild strips TEST_RUNNER_ when passing the value to XCTest.
        args = sys.argv[1:]
        sys.exit(subprocess.run(args, env={**os.environ, "TEST_RUNNER_SAFARI_FIXTURE_URL": url}).returncode)
