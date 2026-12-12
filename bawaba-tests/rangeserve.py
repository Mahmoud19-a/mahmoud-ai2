"""A small web server with HTTP range requests, like a game developer's update server.

python3 rangeserve.py <folder> <port>
"""
import functools
import http.server
import os
import re
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        r = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not r or not os.path.isfile(path):
            return super().do_GET()
        a, b = map(int, re.match(r'bytes=(\d+)-(\d+)', r).groups())
        with open(path, 'rb') as f:
            f.seek(a)
            data = f.read(b + 1 - a)
        self.send_response(206)
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (a, a + len(data) - 1, os.path.getsize(path)))
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[2])), functools.partial(Handler, directory=sys.argv[1])).serve_forever()
