"""One-time, local Windows provisioning for the Watcher. No remote calls."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
import secrets
import time
from urllib.parse import parse_qs

from raid_credentials412 import LOCATION, provision

_FORM = """<!doctype html><html lang=en><meta charset=utf-8>
<title>Olympus • Warcraft Logs setup</title>
<style>body{font:17px/1.5 system-ui;background:#111821;color:#eee;margin:8vh auto;width:min(90vw,32rem)}
h1{color:#efca74}input,button{display:block;margin:.3em 0 1em;padding:.6em;font:inherit;border-radius:.35em}
input{width:95%;background:#222b38;color:white;border:1px solid #65738b}
button{background:#e6bf68;color:#141c28;border:0;font-weight:bold}</style>
<h1>Titan Vanguard</h1><h2>Connect Warcraft Logs</h2>
<p>This saves the public report client on this PC under your Windows account. Only the Watcher needs it to read public raids. No private logs or account authorization are requested.</p>
<form method=post autocomplete=off action="/save">
<input type=hidden name=once value="NONCE">
<label>Client ID<input type=password name=client required autocomplete=off maxlength=128></label>
<label>Client secret<input type=password name=credential required autocomplete=new-password maxlength=512></label>
<button>Protect on this PC</button></form></html>"""


class _Setup(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def _reply(self, status, text):
        payload = text.encode()
        self.send_response(status)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'same-origin')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Content-Security-Policy',
                         "default-src 'none'; form-action 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path == '/' and self.headers.get('Host') == self.server.host:
            self._reply(200, _FORM.replace('NONCE', self.server.once))
        else:
            self._reply(404, 'Unavailable')

    def do_POST(self):
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if (self.path != '/save' or self.headers.get('Host') != self.server.host
                    or self.headers.get('Origin') != 'http://' + self.server.host
                    or self.headers.get_content_type() != 'application/x-www-form-urlencoded'
                    or not 0 < n <= 4096 or time.monotonic() >= self.server.until):
                raise ValueError()
            raw = self.rfile.read(n)
            if len(raw) != n or time.monotonic() >= self.server.until:
                raise ValueError()
            fields = parse_qs(raw.decode(), strict_parsing=True, max_num_fields=3)
            if fields.get('once') != [self.server.once]:
                raise ValueError()
            provision(fields['client'][0], fields['credential'][0])
            self.server.saved = True
        except Exception:
            self._reply(400, 'Not saved. Check the fields and the local credential file.')
            return
        self._reply(200, 'Client protected for this Windows account. Setup has closed.')


def main():
    if os.name != 'nt' or LOCATION.exists() or not LOCATION.parent.is_dir():
        raise SystemExit('Requires a Windows Watcher installation with no saved client.')
    with HTTPServer(('127.0.0.1', 0), _Setup) as server:
        server.saved = False
        server.once = secrets.token_urlsafe(32)
        server.host = '127.0.0.1:' + str(server.server_port)
        server.timeout = 1
        server.until = time.monotonic() + 600
        print('One-time setup for this PC at http://' + server.host + '/', flush=True)
        while not server.saved and time.monotonic() < server.until:
            server.handle_request()
        if not server.saved:
            raise SystemExit('Setup expired without saving a client.')


if __name__ == '__main__':
    main()
