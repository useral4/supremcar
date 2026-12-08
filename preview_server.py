import io
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parent
routes = set(json.loads((root / 'service-routes.json').read_text(encoding='utf-8')))
shell_files = {'/index.html', '/vanta-stage.css', '/suprem-stage.css', '/stage-library.css',
               '/service-page.css', '/catalog.js', '/service-scenes.js', '/service-content.js',
               '/service-clips.js', '/clip-player.js', '/catalog-search.js', '/editorial.js',
               '/stage-library.js', '/suprem-stage.js'}


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)

    def end_headers(self):
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        super().end_headers()

    def send_head(self):
        parsed = urlsplit(self.path)
        route = parsed.path
        if route.endswith('.html') and route[:-5] in routes:
            self.send_response(301)
            self.send_header('Location', route[:-5] + ('?' + parsed.query if parsed.query else ''))
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        if route in routes:
            self.path = route + '.html'
        asset = Path(self.translate_path(route))
        if (route in routes or route in shell_files or route == '/' or
                (route.startswith('/assets/') and asset.is_file() and asset.resolve().is_relative_to(root / 'assets'))):
            return super().send_head()
        if route == '/robots.txt':
            content = b'User-agent: *\nDisallow: /\n'
            content_type, status = 'text/plain', 200
        else:
            content = (root / '404.html').read_bytes()
            content_type, status = 'text/html; charset=utf-8', 404
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(content)))
        self.end_headers()
        return io.BytesIO(content)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 4179), PreviewHandler) as server:
        print(f'http://127.0.0.1:{server.server_port}/', flush=True)
        server.serve_forever()
