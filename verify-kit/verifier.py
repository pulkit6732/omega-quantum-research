"""Independent verifier for the HEOM verification kit v2. Uses ONLY public software: QuTiP >= 5 and numpy. No author code.

For each case it recomputes from scratch with QuTiP's HEOM solver:
  v_N   = the observable with the hierarchy truncated at depth N (the number the bound B is about),
  v_ref = a deeper reference on a depth ladder (e.g. 16, 20); unc = |last change| on that ladder,
and checks the authors' bound B:   VALID  if B >= |v_ref - v_N| - unc
                                   USEFUL if B <= 10 |v_ref - v_N|
It can also re-check the "deepen until stable" events (naive rules A and B), and explore a system you choose yourself.

Command line:
  python verifier.py --list                                 # cases in the kit
  python verifier.py --ids N2-0-sx-t4-N6 --ladder quick     # one case
  python verifier.py --suite NAIVE2 --limit 3               # first three
  python verifier.py --own '{"kind":"DL","lam":1,"gamma":0.5,"T":0.5,"eps":0.5,"Delta":1,"obs":"sz","t":5,"N":4}'
Add --jsonl for machine-readable progress (the app uses this)."""
import argparse, json, sys, time, math
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DATA = HERE / 'app' / 'data' / 'cases.json'
SZ, SX = np.diag([1.0, -1.0]), np.array([[0.0, 1.0], [1.0, 0.0]]); OBS = {'sz': SZ, 'sx': SX}
OPT = {'atol': 1e-12, 'rtol': 1e-11, 'nsteps': 10 ** 7, 'progress_bar': False}
LADDERS = {'quick': (10, 14), 'standard': (16, 20), 'full': (16, 20, 24)}
JSONL = False


def emit(**ev):
    if JSONL:
        print(json.dumps(ev, default=float), flush=True)
    elif ev.get('type') == 'log':
        print(ev['msg'], flush=True)


def decompose(kind, lam, gamma, T, M=3):
    """Textbook pole + Matsubara expansion of C(t) = (1/pi) int J(w) [coth(w/2T) cos wt - i sin wt] dw = sum c_k exp(-nu_k t).
    DL: J = 2 lam gamma w/(w^2+gamma^2);  BO (w0 = 1): J = 2 lam gamma w/((1-w^2)^2+gamma^2 w^2)."""
    beta = 1.0 / T
    num = np.array([2 * lam * gamma, 0.0])
    den = np.array([1.0, 0.0, gamma ** 2]) if kind == 'DL' else np.array([1.0, 0.0, gamma ** 2 - 2.0, 0.0, 1.0])
    c, nu = [], []
    for p in np.roots(den):
        if p.imag < -1e-12:
            res = np.polyval(num, p) / np.polyval(np.polyder(den), p)
            c.append(-2j * res * (1 / np.expm1(beta * p) + 1)); nu.append(1j * p)
    for m in range(1, M + 1):
        vm = 2 * np.pi * m / beta
        c.append(-2j * (np.polyval(num, -1j * vm) / np.polyval(den, -1j * vm)) / beta); nu.append(vm + 0j)
    return [dict(c_re=float(z.real), c_im=float(z.imag), nu_re=float(w.real), nu_im=float(w.imag)) for z, w in zip(c, nu)]


def _qt():
    try:
        import qutip as qt
        from qutip.solver.heom import HEOMSolver, BosonicBath
    except ImportError:
        sys.exit('QuTiP is not installed here. Run the start script (it installs it), or: pip install "qutip>=5" numpy')
    return qt, HEOMSolver, BosonicBath


def n_exponents(case):
    """QuTiP (combine=True) merges equal nu, so K = number of distinct values in nu and conj(nu)."""
    return len({(round(e['nu_re'], 10), round(s * e['nu_im'], 10)) for e in case['exponents'] for s in (1, -1)})


def n_ados(case, D):
    K = n_exponents(case)
    return math.comb(D + K, K)


class Runner:
    def __init__(self):
        self.cache = {}

    def values(self, s, D, t):
        """<sz>, <sx> at time t, hierarchy truncated at depth D."""
        key = (json.dumps(s['exponents']), s['eps'], s['Delta'], D, t)
        if key not in self.cache:
            qt, HEOMSolver, BosonicBath = _qt()
            c = np.array([e['c_re'] + 1j * e['c_im'] for e in s['exponents']]); nu = np.array([e['nu_re'] + 1j * e['nu_im'] for e in s['exponents']])
            vk = list(np.concatenate([nu, nu.conj()]))
            b = BosonicBath(qt.Qobj(SZ / 2), list(np.concatenate([c / 2, c.conj() / 2])), vk, list(np.concatenate([c / 2j, -c.conj() / 2j])), vk, combine=True)
            H = qt.Qobj(s['eps'] / 2 * SZ + s['Delta'] / 2 * SX); rho0 = qt.Qobj(np.diag([1.0, 0.0])); t0 = time.time()
            st = HEOMSolver(H, b, max_depth=D, options=dict(OPT, store_states=True)).run(rho0, [0.0, t]).states[-1].full()
            self.cache[key] = {k: float(np.real((O @ st).trace())) for k, O in OBS.items()}
            emit(type='depth', D=D, seconds=round(time.time() - t0, 2), ados=n_ados(s, D))
        return self.cache[key]

    def reference(self, s, t, ladder, above):
        depths = [d for d in ladder if d > above]
        while len(depths) < 2:
            depths.append((depths[-1] if depths else above) + 4)
        prev = None
        for D in depths:
            emit(type='log', msg=f'  reference depth {D} ({n_ados(s, D):,} auxiliary density operators)')
            v = self.values(s, D, t)
            if prev is not None:
                unc = {k: abs(v[k] - prev[k]) for k in v}
            prev = v
        return prev, unc, depths

    def verify(self, c, ladder):
        t0 = time.time(); emit(type='start', id=c['id'], N=c['N'], ladder=list(ladder))
        emit(type='log', msg=f"{c['id']}: depth N={c['N']} ({n_ados(c, c['N']):,} ADOs)")
        vN = self.values(c, c['N'], c['t'])[c['observable']]
        ref, unc, depths = self.reference(c, c['t'], ladder, c['N'])
        true, u, B = abs(ref[c['observable']] - vN), unc[c['observable']], c['certified_bound']
        r = dict(type='result', id=c['id'], vN=vN, v_ref=ref[c['observable']], true=true, unc=u, B=B, ref_depths=depths,
                 valid=B >= true - u, useful=B <= 10 * true, ratio=B / max(true, 1e-300), seconds=round(time.time() - t0, 1))
        rec = c.get('recorded')
        if rec:
            r['recorded_true'] = rec['true']; r['agrees_with_record'] = abs(true - rec['true']) <= max(1e-6, 10 * (u + rec['unc']), 1e-3 * rec['true'])
        emit(**r)
        if not JSONL:
            print(f"{c['id']:28s} true {true:.3e} unc {u:.1e} B {B:.3e} B/true {r['ratio']:9.4f} {'VALID' if r['valid'] else 'VIOLATION'} {'useful' if r['useful'] else 'loose'}"
                  + (f"  record {rec['true']:.3e} {'agrees' if r['agrees_with_record'] else 'DIFFERS'}" if rec else ''), flush=True)
        return r

    def naive(self, f, s, ladder):
        lag = 1 if f['rule'] == 'A' else 2
        v = {D: self.values(s, D, f['t'])[f['obs']] for D in range(1, f['D_stop'] + 1)}
        stops = all(abs(v[D] - v[D - lag]) >= f['tol'] for D in range(lag + 1, f['D_stop'])) and abs(v[f['D_stop']] - v[f['D_stop'] - lag]) < f['tol']
        ref, unc, _ = self.reference(s, f['t'], ladder, f['D_stop'])
        err = abs(ref[f['obs']] - v[f['D_stop']]); fooled = stops and err > f['tol'] + unc[f['obs']]
        r = dict(type='naive', system=f['case_system'], obs=f['obs'], t=f['t'], rule=f['rule'], tol=f['tol'], D_stop=f['D_stop'], stops=stops, error=err, fooled=fooled)
        emit(**r)
        if not JSONL:
            print(f"naive {f['case_system']} {f['obs']} t={f['t']:g} rule {f['rule']} tol {f['tol']:g}: stops at D={f['D_stop']} {stops}, true error {err:.2e} -> {'FOOLED' if fooled else 'not confirmed'}", flush=True)
        return r

    def own(self, p, ladder):
        """A system you choose: shows where the naive rules stop and how wrong they are there. B needs the withheld method: see CHALLENGE.md."""
        s = dict(id='your-system', exponents=decompose(p['kind'], p['lam'], p['gamma'], p['T']), eps=p['eps'], Delta=p['Delta'])
        dmax = int(p.get('Dmax', 10)); tol = float(p.get('tol', 1e-3)); obs = p['obs']; t = float(p['t'])
        emit(type='start', id='your-system', N=dmax, ladder=list(ladder))
        v = {}
        for D in range(1, dmax + 1):
            v[D] = self.values(s, D, t)[obs]
        ref, unc, depths = self.reference(s, t, ladder, dmax)
        rows = [dict(D=D, value=v[D], error=abs(ref[obs] - v[D]), stepA=abs(v[D] - v[D - 1]) if D > 1 else None) for D in v]
        stopA = next((D for D in range(2, dmax + 1) if abs(v[D] - v[D - 1]) < tol), None)
        stopB = next((D for D in range(3, dmax + 1) if abs(v[D] - v[D - 2]) < tol), None)
        r = dict(type='own', exponents=s['exponents'], rows=rows, v_ref=ref[obs], unc=unc[obs], ref_depths=depths, tol=tol,
                 stopA=stopA, errA=abs(ref[obs] - v[stopA]) if stopA else None, stopB=stopB, errB=abs(ref[obs] - v[stopB]) if stopB else None)
        emit(**r)
        if not JSONL:
            for x in rows:
                print(f"D={x['D']:2d}  value {x['value']: .10f}  true error {x['error']:.2e}")
            print(f"rule A stops at {stopA} (error {r['errA']}); rule B stops at {stopB} (error {r['errB']}); tol {tol:g}")
        return r


def load_data(path=DATA):
    try:
        with open(path, encoding='utf-8') as fh:
            return json.load(fh)
    except (OSError, ValueError) as e:
        sys.exit(f'cannot read {path}: {e}')


def main():
    global JSONL
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--suite', default='all'); ap.add_argument('--ids', default=''); ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--ladder', default='standard', choices=list(LADDERS)); ap.add_argument('--naive', type=int, default=0)
    ap.add_argument('--own', default=''); ap.add_argument('--list', action='store_true'); ap.add_argument('--jsonl', action='store_true')
    ap.add_argument('--data', default=str(DATA)); a = ap.parse_args(); JSONL = a.jsonl; L = LADDERS[a.ladder]; R = Runner()
    if a.own:
        try:
            p = json.loads(a.own)
        except ValueError as e:
            sys.exit(f'--own is not valid JSON: {e}')
        R.own(p, L); emit(type='done'); return
    K = load_data(a.data)
    if a.list:
        for c in K['cases']:
            print(f"{c['id']:28s} {c['suite']:8s} {c['bath']['kind']} obs {c['observable']} t {c['t']:g} N {c['N']:2d}  ~{n_ados(c, max(c['N'] + 4, 16)):,} ADOs at reference")
        return
    ids = [x for x in a.ids.split(',') if x]
    cs = [c for c in K['cases'] if (c['id'] in ids if ids else a.suite in ('all', c['suite']))]
    cs = cs[:a.limit] if a.limit else cs
    if ids and len(cs) != len(ids):
        sys.exit(f'unknown case id(s): {sorted(set(ids) - {c["id"] for c in cs})}')
    rs = [R.verify(c, L) for c in cs]
    ns = [R.naive(f, K['naive_systems'][f['case_system']], L) for f in K.get('naive_fooled', [])[:a.naive]]
    summ = dict(type='summary', cases=len(rs), violations=sum(not r['valid'] for r in rs), useful=sum(r['useful'] for r in rs),
                record_disagreements=sum(r.get('agrees_with_record') is False for r in rs), naive_checked=len(ns), naive_fooled=sum(n['fooled'] for n in ns))
    emit(**summ); emit(type='done')
    if not JSONL:
        print(f"\nSUMMARY: {summ['cases']} cases, {summ['violations']} violations, {summ['useful']} useful (B <= 10x true), "
              f"{summ['record_disagreements']} disagreements with the recorded truth; naive fooled confirmed {summ['naive_fooled']}/{summ['naive_checked']}")


if __name__ == '__main__':
    main()
