"""E2E dev server: serves the app's www/ plus /e2e.html (index.html with an
injected MHNative shim backed by /tmp/e2e/fixture.json). Nothing in the
app tree is modified. Usage: python3 scripts/e2e_server.py [port]"""
import http.server
import json
import os
import re
import time
import socketserver
import sys
import urllib.parse

WWW = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www'
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8043

SHIM = r"""
/* instrumented stand-in for the Kotlin MHNative bridge — mirrors
   MainActivity.SaveBridge's direct-mode surface exactly */
window.__FIXTURE = __FIXTURE__;
window.__e2e = { calls: [], t0: performance.now(), done: false, itemRows: 0, errors: [] };
window.__e2eFlush = function () {
  var s = document.getElementById('e2e-stats');
  if (s) s.textContent = JSON.stringify(window.__e2e);
  else setTimeout(window.__e2eFlush, 50);
};
window.addEventListener('error', function (e) {
  window.__e2e.errors.push(String(e.message) + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
  window.__e2eFlush();
});
window.addEventListener('unhandledrejection', function (e) {
  window.__e2e.errors.push('REJECT: ' + String(e.reason && e.reason.message ? e.reason.message : e.reason) + ' ||| ' + String(e.reason && e.reason.stack ? e.reason.stack : ''));
  window.__e2eFlush();
});
function mark(name) {
  window.__e2e.calls.push({ n: name, t: Math.round(performance.now() - window.__e2e.t0) });
  window.__e2eFlush();
}
var FX = window.__FIXTURE;
/* reshape the fixture to the folder shape under test:
   port  = khorne-ports/MH4U with the full sdmc/... tree inside
   bare  = the data/00000001 folder itself (system + user1 loose)
   sdmc  = the sdmc folder picked directly */
(function () {
  var layout = new URLSearchParams(location.search).get('layout') || 'port';
  var SLOT = 'sdmc/Nintendo 3DS/00000000000000000000000000000000/00000000000000000000000000000000/title/00040000/00126300/data/00000001';
  if (layout === 'jp') {
    window.__e2eJp = true;
    var JP = FX.jpSlot;   /* already the data folder path */
    FX.files = FX.files.filter(function (f) {
      return f.p === 'mh4u-in-use.txt' || f.p === 'config.json' || f.p.indexOf(JP + '/') === 0;
    }).map(function (f) {
      return { p: f.p, s: f.p === JP + '/user1' ? 81336 : f.s, m: f.m };
    });
  } else if (layout === 'junk') {
    FX.root = '/storage/emulated/0/Downloads';
    FX.files = [{ p: 'readme.txt', s: 120, m: 1 }, { p: 'photo.jpg', s: 900000, m: 1 }, { p: 'backup.zip', s: 5400000, m: 1 }];
  } else if (layout === 'bare') {
    FX.root = '/storage/emulated/0/data/00000001';
    FX.files = FX.files.map(function (f) {
      var n = { p: f.p.split('/').pop(), s: f.s, m: f.m };
      if (!/^(system|user[123]|mh4u-in-use\.txt|config\.json)$/.test(n.p)) n.p = null;
      return n;
    }).filter(Boolean);
  } else if (layout === 'sdmc') {
    FX.root = '/storage/emulated/0/sdmc';
    FX.files = FX.files.map(function (f) {
      if (f.p.indexOf(SLOT + '/') === 0) return { p: f.p.slice('sdmc/'.length), s: f.s, m: f.m };
      return null;
    }).filter(Boolean);
  }
  window.__e2eLayout = layout;
})();
window.MHNative = {
  getSaveMode: function () {
    mark('getSaveMode');
    return JSON.stringify({ mode: 'direct', root: FX.root, granted: true });
  },
  listFilesDirect: function (root) {
    mark('listFilesDirect(' + root + ')');
    return JSON.stringify(FX.files);
  },
  readFileBase64Direct: function (root, p) {
    mark('read:' + p.split('/').pop() + '(' + (p.endsWith('user1') ? (window.__e2eJp && /0011d700/.test(p) ? '81336B' : '81408B') : 'small') + ')');
    var t = performance.now();
    var b64 = '';
    if (/user1$/.test(p)) b64 = (window.__e2eJp && /0011d700/.test(p)) ? (FX.user1jp || FX.user1) : FX.user1;
    else if (/mh4u-in-use\.txt$/.test(p)) b64 = btoa(FX.inUse);
    else if (/system$/.test(p)) b64 = '';
    window.__e2e.calls.push({ n: 'read-done', t: Math.round(performance.now() - window.__e2e.t0),
      dur: Math.round(performance.now() - t) });
    return b64;
  },
  statFilesDirect: function (root, pj) {
    mark('statFilesDirect');
    var byPath = {};
    FX.files.forEach(function (f) { byPath[f.p] = f; });
    return JSON.stringify(JSON.parse(pj).map(function (p) { return byPath[p] || { p: p, s: 0, m: 0 }; }));
  },
  setDirectRoot: function (p) { mark('setDirectRoot'); return true; },
  clearDirectRoot: function () { mark('clearDirectRoot'); },
  forgetFolder: function () { mark('forgetFolder'); },
  scanAsync: function () { mark('scanAsync'); setTimeout(function () { MHSave._onScan(JSON.stringify([FX.root])); }, 5); },
  rescanAsync: function () { mark('rescanAsync'); setTimeout(function () { MHSave._onScan(JSON.stringify([FX.root])); }, 5); },
  pickFolder: function () { mark('pickFolder'); },
  requestAllFiles: function () { mark('requestAllFiles'); },
  allFilesAccess: function () { return true; },
  listFiles: function () { return '[]'; },
  readFileBase64: function () { return ''; },
  statFiles: function () { return '[]'; }
};
/* watch when the item box actually gets its rows, and when render settles */
var obs = new MutationObserver(function () {
  var el = document.getElementById('sv-items');
  if (el && el.children.length && !window.__e2e.done) {
    window.__e2e.itemRows = el.children.length;
    window.__e2e.doneAt = Math.round(performance.now() - window.__e2e.t0);
    window.__e2e.done = true;
    window.__e2eFlush();
  }
});
document.addEventListener('DOMContentLoaded', function () { obs.observe(document.body, { childList: true, subtree: true }); });
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WWW, **kw)

    def log_message(self, fmt, *args):
        pass

    def _send(self, body, ctype):
        self.send_response(200)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/e2e.html':
            with open(os.path.join(WWW, 'index.html'), encoding='utf-8') as f:
                html = f.read()
            shim_tag = '<script src="/e2e_shim.js"></script>'
            # inject before the app's first script tag
            idx = html.find('<script')
            html = html[:idx] + shim_tag + '\n  ' + html[idx:]
            html = html.replace('</body>', '<div id="e2e-stats" style="display:none"></div></body>')
            # cache-bust every script+css so a rebuilt app always loads fresh
            bust = str(int(time.time()))
            html = re.sub(r'(src|href)="(js/|css/)([^"]+)"', r'\1="\2\3?v=' + bust + '"', html)
            self._send(html.encode('utf-8'), 'text/html; charset=utf-8')
        elif path == '/e2e_shim.js':
            with open('/tmp/e2e/fixture.json', encoding='utf-8') as f:
                fixture = f.read()
            js = SHIM.replace('__FIXTURE__', fixture)
            self._send(js.encode('utf-8'), 'application/javascript')
        else:
            super().do_GET()


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == '__main__':
    with Server(('127.0.0.1', PORT), Handler) as httpd:
        print(f'serving on http://127.0.0.1:{PORT}/e2e.html', flush=True)
        httpd.serve_forever()
