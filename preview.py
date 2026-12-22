"""Preview the public website locally with clean routes and video seeking."""
import http.server, socketserver, sys, os, re

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.mjs': 'text/javascript',
        '.js':  'text/javascript',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
    }

    def translate_path(self, url):
        """Mirror the site's extensionless page URLs while keeping real files first."""
        path = super().translate_path(url)
        if not os.path.exists(path) and os.path.isfile(path + '.html'):
            return path + '.html'
        return path

    def end_headers(self):
        # local development: never serve a stale module or stylesheet
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

    def send_head(self):
        """SimpleHTTPRequestHandler cannot answer Range requests, which some
        browsers need before they will start a large video. Serve 206 for a
        byte range and fall back to the default behaviour otherwise."""
        rng = self.headers.get('Range')
        if not rng:
            return super().send_head()
        path = self.translate_path(self.path)
        if os.path.isdir(path) or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)\s*$', rng)
        if not m:
            return super().send_head()
        size = os.path.getsize(path)
        first, last = m.group(1), m.group(2)
        if first == '':
            length = min(int(last or 0), size)
            start, end = size - length, size - 1
        else:
            start = int(first)
            end = int(last) if last else size - 1
        if start >= size or start > end:
            self.send_response(416)
            self.send_header('Content-Range', 'bytes */%d' % size)
            self.end_headers()
            return None
        end = min(end, size - 1)
        f = open(path, 'rb')
        f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        return _Slice(f, end - start + 1)

    def log_message(self, fmt, *args):
        msg = fmt % args
        if ' 404 ' in msg or ' 500 ' in msg:
            sys.stderr.write('  missing: %s\n' % msg)


class _Slice:
    """A read-limited view of an open file, so copyfile stops at the range."""
    def __init__(self, f, length):
        self.f, self.left = f, length
    def read(self, n=-1):
        if self.left <= 0:
            return b''
        if n is None or n < 0:
            n = self.left
        data = self.f.read(min(n, self.left))
        self.left -= len(data)
        return data
    def close(self):
        self.f.close()


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    def handle_error(self, request, client_address):
        # a browser aborting a video request is normal; do not shout about it
        exc = sys.exc_info()[0]
        if exc and issubclass(exc, (BrokenPipeError, ConnectionResetError)):
            return
        super().handle_error(request, client_address)


try:
    with Server(('127.0.0.1', PORT), Handler) as httpd:
        httpd.serve_forever()
except KeyboardInterrupt:
    print('\n  PRIME-CAE server stopped.\n')
