"""Local app server for the HEOM verification kit v2. Python standard library only; listens on 127.0.0.1 only.
Serves the app (app/) and runs verifier.py in a subprocess for live checks.  Usage: python server.py [--port 8765] [--no-browser]"""
import argparse, json, subprocess, sys, threading, time, uuid, webbrowser, os, platform
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

HERE = Path(__file__).resolve().parent; APP = HERE / 'app'
LADDERS = ('quick', 'standard', 'full')
RANGES = dict(lam=(0.5, 3), gamma=(0.1, 2), T=(0.1, 2), eps=(0, 1), Delta=(0.5, 1.5), t=(0.5, 10), Dmax=(2, 12), tol=(1e-6, 1e-1))
JOBS, LOCK = {}, threading.Lock()


def env_status():
    try:
        out = subprocess.run([sys.executable, '-c', 'import qutip, numpy; print(qutip.__version__, numpy.__version__)'], capture_output=True, text=True, timeout=60)
        ok = out.returncode == 0; ver = out.stdout.split() if ok else []
    except (OSError, subprocess.SubprocessError):
        ok, ver = False, []
    return dict(live=ok, qutip=ver[0] if ok else None, numpy=ver[1] if ok else None, python=platform.python_version(), cpus=os.cpu_count(), os=platform.system())


ENV = None
try:
    with open(APP / 'data' / 'cases.json', encoding='utf-8') as fh:
        KNOWN = {c['id'] for c in json.load(fh)['cases']}
except (OSError, ValueError) as e:
    sys.exit(f'cannot read app/data/cases.json: {e}')


def run_job(job, args):
    try:
        p = subprocess.Popen([sys.executable, '-u', str(HERE / 'verifier.py'), '--jsonl', *args], cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    except OSError as e:
        job.update(state='error', error=str(e)); return
    job['proc'] = p
    for line in p.stdout:
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except ValueError:
            ev = dict(type='log', msg=line)
        with LOCK:
            job['events'].append(ev)
    p.wait()
    with LOCK:
        if job['state'] == 'running':
            job['state'] = 'done' if p.returncode == 0 else 'error'
            if p.returncode:
                job['error'] = f'verifier exited with code {p.returncode}'
        job['ended'] = time.time()


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(APP), **k)

    def log_message(self, *a):
        pass

    def send_json(self, obj, code=200):
        b = json.dumps(obj, default=float).encode(); self.send_response(code)
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(b)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > 100_000:
            raise ValueError('request too large')
        return json.loads(self.rfile.read(n) or b'{}')

    def do_GET(self):
        global ENV
        if self.path == '/api/status':
            if ENV is None:
                ENV = env_status()
            busy = any(j['state'] == 'running' for j in JOBS.values())
            return self.send_json(dict(ENV, busy=busy))
        if self.path.startswith('/api/job/'):
            j = JOBS.get(self.path.rsplit('/', 1)[-1])
            if not j:
                return self.send_json(dict(error='no such job'), 404)
            with LOCK:
                return self.send_json({k: v for k, v in j.items() if k != 'proc'} | dict(elapsed=round((j.get('ended') or time.time()) - j['started'], 1)))
        return super().do_GET()

    def do_POST(self):
        try:
            q = self.body()
        except ValueError as e:
            return self.send_json(dict(error=f'bad request: {e}'), 400)
        if self.path.startswith('/api/cancel/'):
            j = JOBS.get(self.path.rsplit('/', 1)[-1])
            if j and j['state'] == 'running' and j.get('proc'):
                j['proc'].kill(); j['state'] = 'cancelled'
            return self.send_json(dict(ok=True))
        if self.path != '/api/run':
            return self.send_json(dict(error='unknown endpoint'), 404)
        if any(j['state'] == 'running' for j in JOBS.values()):
            return self.send_json(dict(error='A check is already running. Wait for it or cancel it.'), 409)
        ladder = q.get('ladder', 'standard')
        if ladder not in LADDERS:
            return self.send_json(dict(error='ladder must be quick, standard or full'), 400)
        if q.get('mode') == 'own':
            p = q.get('params') or {}
            try:
                clean = dict(kind=p['kind'], obs=p['obs'])
                if clean['kind'] not in ('DL', 'BO') or clean['obs'] not in ('sz', 'sx'):
                    raise ValueError('kind must be DL or BO; observable sz or sx')
                for k, (lo, hi) in RANGES.items():
                    v = float(p[k])
                    if not lo <= v <= hi:
                        raise ValueError(f'{k} must be between {lo} and {hi}')
                    clean[k] = int(v) if k == 'Dmax' else v
            except (KeyError, TypeError, ValueError) as e:
                return self.send_json(dict(error=f'invalid parameters: {e}'), 400)
            args = ['--own', json.dumps(clean), '--ladder', ladder]
        else:
            ids = q.get('ids') or []
            if not ids or not all(isinstance(i, str) and i in KNOWN for i in ids) or len(ids) > 200:
                return self.send_json(dict(error='unknown or missing case ids'), 400)
            args = ['--ids', ','.join(ids), '--ladder', ladder]
        jid = uuid.uuid4().hex[:12]; JOBS[jid] = dict(id=jid, state='running', events=[], started=time.time(), request=q)
        threading.Thread(target=run_job, args=(JOBS[jid], args), daemon=True).start()
        return self.send_json(dict(job=jid))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--port', type=int, default=8765); ap.add_argument('--no-browser', action='store_true'); a = ap.parse_args()
    try:
        srv = ThreadingHTTPServer(('127.0.0.1', a.port), H)
    except OSError as e:
        sys.exit(f'cannot listen on port {a.port} ({e}). Is the app already open? Try: python server.py --port 8780')
    url = f'http://127.0.0.1:{a.port}/'
    print(f'HEOM verification kit is running at {url}\nKeep this window open while you use it. Press Ctrl+C to stop.', flush=True)
    if not a.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('stopped')


if __name__ == '__main__':
    main()
