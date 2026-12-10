'use strict';
/* HEOM verification kit v2: app logic. Replay works offline from data.js; Live talks to server.py on 127.0.0.1. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let TEXT = window.KIT_DATA_TEXT, D = JSON.parse(TEXT);
const SHIPPED = window.KIT_DATA_SHA256;
const S = { mode: 'replay', live: false, served: location.protocol.startsWith('http'), sel: new Set(), results: {}, job: null, seen: 0, tampered: null };

const fmt = x => x == null || !isFinite(x) ? '–' : (Math.abs(x) >= 1e4 || Math.abs(x) < 1e-3) && x !== 0 ? x.toExponential(2) : (+x.toPrecision(3)).toString();
const ratio = c => c.recorded ? c.certified_bound / Math.max(c.recorded.true, 1e-300) : null;
function status(c, r) {
  const t = r ? r.true : c.recorded && c.recorded.true, u = r ? r.unc : c.recorded && c.recorded.unc;
  if (t == null) return 'na';
  if (c.certified_bound < t - u) return 'violation';
  return c.certified_bound <= 10 * t ? 'useful' : 'loose';
}
const PILL = { useful: ['ok', 'valid · useful'], loose: ['loose', 'valid · loose'], violation: ['bad', 'VIOLATION'], na: ['na', 'truth not recorded'] };
const pill = s => `<span class="pill ${PILL[s][0]}">${PILL[s][1]}</span>`;
function nExp(c) { const s = new Set(); for (const e of c.exponents) for (const g of [1, -1]) s.add(e.nu_re.toFixed(10) + ',' + (g * e.nu_im).toFixed(10)); return s.size; }
function comb(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
const LAD = { quick: [10, 14], standard: [16, 20], full: [16, 20, 24] };
function cost(c, ladder = $('#ladder').value) { const K = nExp(c), ds = LAD[ladder].filter(d => d > c.N); while (ds.length < 2) ds.push((ds.at(-1) || c.N) + 4); return ds.reduce((a, d) => a + comb(d + K, K), 0) * Math.max(c.t, 1); }
const estSec = c => Math.max(2, Math.round(cost(c) * 1.1e-4));

/* ---------- tabs and mode ---------- */
function showTab(name) {
  $$('.tab').forEach(b => { const on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  $$('.panel').forEach(p => p.classList.toggle('on', p.id === 'tab-' + name));
}
$$('.tab').forEach(b => b.onclick = () => showTab(b.dataset.tab));
function setMode(m) {
  if (m === 'live' && !S.live) return;
  S.mode = m;
  for (const [id, on] of [['#mode-replay', m === 'replay'], ['#mode-live', m === 'live']]) { $(id).classList.toggle('on', on); $(id).setAttribute('aria-pressed', on); }
  $('#run').textContent = m === 'live' ? 'Check selected on this computer' : 'Replay selected';
  $('#ladder').disabled = m !== 'live';
  renderSel();
}
$('#mode-replay').onclick = () => setMode('replay');
$('#mode-live').onclick = () => setMode('live');

async function probe() {
  const env = $('#env');
  if (!S.served) { env.innerHTML = 'Opened as a file: <b>Replay</b> works. For <b>Live</b> checks, start the app with <code>START (Windows).bat</code> or <code>./start.sh</code>.'; $('#mode-live').disabled = true; return; }
  try {
    const r = await (await fetch('api/status', { cache: 'no-store' })).json();
    S.live = !!r.live;
    env.innerHTML = r.live ? `Live engine ready: <b class="live">QuTiP ${r.qutip}</b>, numpy ${r.numpy}, Python ${r.python}, ${r.cpus} CPU threads, ${r.os}. Nothing leaves this computer.`
      : `Live engine not available (QuTiP is not installed for Python ${r.python}). Replay works. Re-run the start script to install it.`;
    $('#mode-live').disabled = !r.live;
    if (r.live) setMode('live');
  } catch (e) { env.textContent = 'Live engine not reachable. Replay works. Start the app with the start script to enable Live.'; $('#mode-live').disabled = true; }
}

/* ---------- overview ---------- */
function tiles() {
  const rec = D.cases.filter(c => c.suite === 'NAIVE2' && c.recorded);
  const viol = rec.filter(c => status(c) === 'violation').length, useful = rec.filter(c => status(c) === 'useful').length, h = D.headline;
  const T = [
    ['Instances recorded', `${rec.length}<small>/${h.planned}</small>`, `${h.planned - rec.length} not in this snapshot`, ''],
    ['Violations', viol, 'bound below the truth', viol ? 'bad' : 'good'],
    ['Useful (≤ 10× true)', useful, `${h.needed} needed of ${h.planned} for the pre-registered bar`, useful >= h.needed ? 'good' : 'warn'],
    ['Median B / true', fmt(median(rec.map(ratio))), '1.0 means the bound equals the error', ''],
    ['STRESS4 cases', D.cases.filter(c => c.suite === 'STRESS4').length, 'bounds only: you compute the truth', '']];
  $('#tiles').innerHTML = T.map(([k, v, d, cl]) => `<div class="tile ${cl}"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`).join('');
  $('#snapshot').textContent = `Data source: ${h.shard_source}. Verdict rule fixed before the runs: ${D.rules.verdict_bar}.` + (h.rerun_pairs ? ` ${h.rerun_pairs} instances were run twice on different nodes; largest relative difference ${fmt(h.rerun_max_rel_diff)}.` : '');
  const ns = D.naive_summary && D.naive_summary.by; if (ns) { const v = Object.values(ns); $('#fooled-n').textContent = v.reduce((a, x) => a + x.fooled, 0); $('#fooled-worst').textContent = Math.round(Math.max(...v.map(x => x.worst_err_over_tol))); }
}
const median = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

function chart() {
  const pts = D.cases.filter(c => c.recorded).map(c => ({ c, x: c.recorded.true, y: c.certified_bound, s: status(c) })).filter(p => p.x > 0 && p.y > 0);
  const W = 900, H = 430, m = { l: 64, r: 18, t: 14, b: 46 };
  const all = pts.flatMap(p => [p.x, p.y]), lo = Math.floor(Math.log10(Math.min(...all))), hi = Math.ceil(Math.log10(Math.max(...all)));
  const X = v => m.l + (Math.log10(v) - lo) / (hi - lo) * (W - m.l - m.r), Y = v => H - m.b - (Math.log10(v) - lo) / (hi - lo) * (H - m.t - m.b);
  let g = '';
  for (let e = lo; e <= hi; e += Math.max(1, Math.round((hi - lo) / 8))) {
    g += `<line class="grid" x1="${X(10 ** e)}" x2="${X(10 ** e)}" y1="${m.t}" y2="${H - m.b}"/><line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(10 ** e)}" y2="${Y(10 ** e)}"/>`;
    g += `<text x="${X(10 ** e)}" y="${H - m.b + 16}" text-anchor="middle">1e${e}</text><text x="${m.l - 6}" y="${Y(10 ** e) + 4}" text-anchor="end">1e${e}</text>`;
  }
  const a = 10 ** lo, b = 10 ** hi;
  g += `<line class="ref" x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}"/><line class="ref10" x1="${X(a)}" y1="${Y(a * 10)}" x2="${X(b / 10)}" y2="${Y(b)}"/>`;
  const lx = b / 1e3;
  g += `<text x="${X(lx) + 8}" y="${Y(lx) + 18}">B = true error</text><text x="${X(lx) - 8}" y="${Y(lx * 10) - 8}" text-anchor="end">B = 10× true</text>`;
  const col = { useful: 'var(--ok)', loose: 'var(--loose)', violation: 'var(--bad)' };
  g += pts.map(p => `<circle data-id="${p.c.id}" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4.5" fill="${col[p.s]}"><title>${p.c.id}: true ${fmt(p.x)}, B ${fmt(p.y)} (${fmt(p.y / p.x)}×)</title></circle>`).join('');
  g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle">true error (deep QuTiP reference)</text><text transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">bound B</text>`;
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Scatter of bound against true error for ${pts.length} instances">${g}</svg>`;
  $$('#chart circle').forEach(el => el.onclick = () => detail(el.dataset.id));
}

/* ---------- cases ---------- */
function filtered() {
  const su = $('#f-suite').value, ba = $('#f-bath').value, st = $('#f-status').value, q = $('#f-q').value.trim().toLowerCase();
  return D.cases.filter(c => (su === 'all' || c.suite === su) && (!ba || c.bath.kind === ba) && (!st || status(c, S.results[c.id]) === st) && (!q || c.id.toLowerCase().includes(q)));
}
function table() {
  const rows = filtered();
  $('#table tbody').innerHTML = rows.map(c => {
    const r = S.results[c.id], s = status(c, r);
    const mine = r ? (r.error ? `<span class="pill bad">${r.error}</span>` : `${fmt(r.true)} ${r.replayed ? '<span class="muted">(replayed)</span>' : (r.agrees_with_record === false ? '<span class="pill bad">differs from record</span>' : r.agrees_with_record ? '<span class="muted">matches record</span>' : '')}`)
      : (S.running && S.sel.has(c.id) ? '<span class="muted">queued…</span>' : `<span class="muted">~${estSec(c)} s</span>`);
    return `<tr class="${S.sel.has(c.id) ? 'sel' : ''}" data-id="${c.id}"><td><input type="checkbox" ${S.sel.has(c.id) ? 'checked' : ''} aria-label="select ${c.id}"></td>
      <td><a href="#" class="open">${c.id}</a></td><td>${c.bath.kind}</td><td>${c.observable}</td><td>${c.t}</td><td>${c.N}</td>
      <td class="num">${fmt(c.certified_bound)}</td><td class="num">${c.recorded ? fmt(c.recorded.true) : '–'}</td><td class="num">${fmt(r && r.true != null ? c.certified_bound / r.true : ratio(c))}</td><td>${pill(s)}</td><td>${mine}</td></tr>`;
  }).join('');
  $$('#table tbody tr').forEach(tr => {
    $('input', tr).onchange = e => { e.target.checked ? S.sel.add(tr.dataset.id) : S.sel.delete(tr.dataset.id); tr.classList.toggle('sel', e.target.checked); renderSel(); };
    $('.open', tr).onclick = e => { e.preventDefault(); detail(tr.dataset.id); };
  });
  renderSel();
}
function renderSel() {
  const cs = D.cases.filter(c => S.sel.has(c.id)), t = cs.reduce((a, c) => a + estSec(c), 0);
  $('#sel-info').textContent = `${cs.length} selected` + (cs.length && S.mode === 'live' ? `, roughly ${t < 120 ? t + ' s' : Math.round(t / 60) + ' min'} here` : '');
  $('#run').disabled = !cs.length || S.running;
}
['#f-suite', '#f-bath', '#f-status'].forEach(s => $(s).onchange = table); $('#f-q').oninput = table; $('#ladder').onchange = table;
$('#sel-all').onchange = e => { filtered().forEach(c => e.target.checked ? S.sel.add(c.id) : S.sel.delete(c.id)); table(); };
$('#pick-none').onclick = () => { S.sel.clear(); table(); };
$('#pick-fast').onclick = () => { S.sel.clear(); D.cases.filter(c => c.recorded).sort((a, b) => cost(a) - cost(b)).slice(0, 5).forEach(c => S.sel.add(c.id)); $('#f-suite').value = 'NAIVE2'; table(); };

function banner(html, bad) { const b = $('#run-banner'); b.hidden = !html; b.innerHTML = html || ''; b.classList.toggle('bad', !!bad); }
const log = m => { const l = $('#log'); l.textContent += m + '\n'; l.scrollTop = l.scrollHeight; };

$('#run').onclick = async () => {
  const ids = D.cases.filter(c => S.sel.has(c.id)).map(c => c.id);
  if (S.mode === 'replay') return replay(ids);
  try {
    const r = await fetch('api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, ladder: $('#ladder').value }) });
    const j = await r.json(); if (!r.ok) return banner(j.error, true);
    startJob(j.job, `Checking ${ids.length} case(s) on this computer with QuTiP…`, onCaseEvent);
  } catch (e) { banner('Could not reach the local engine. Is the start window still open?', true); }
};
async function replay(ids) {
  S.running = true; renderSel(); log(`Replay of ${ids.length} recorded result(s). These are our recorded HPC numbers, not recomputed here.`);
  let n = 0;
  for (const id of ids) {
    const c = D.cases.find(x => x.id === id); await new Promise(r => setTimeout(r, 180));
    if (!c.recorded) { S.results[id] = { error: 'no record: use Live' }; log(`${id}: no recorded truth (STRESS4). Switch to Live to compute it.`); }
    else { S.results[id] = { true: c.recorded.true, unc: c.recorded.unc, replayed: true }; n++; log(`${id}: true ${fmt(c.recorded.true)}, B ${fmt(c.certified_bound)} → ${status(c).toUpperCase()}`); }
    banner(`Replaying ${n}/${ids.length}…`); table();
  }
  S.running = false; banner(`Replayed ${n} recorded result(s). Switch to <b>Live</b> to recompute them yourself.`); table();
}
function startJob(id, msg, onEvent) {
  S.job = id; S.seen = 0; S.running = true; S.t0 = Date.now(); banner(msg); $('#cancel').hidden = false; renderSel(); table();
  const tick = async () => {
    let j; try { j = await (await fetch('api/job/' + id, { cache: 'no-store' })).json(); } catch (e) { return setTimeout(tick, 1500); }
    for (const ev of j.events.slice(S.seen)) onEvent(ev); S.seen = j.events.length;
    if (j.state === 'running') { banner(`${msg} ${j.elapsed} s elapsed.`); return setTimeout(tick, 700); }
    S.running = false; $('#cancel').hidden = true; renderSel(); table();
    if (j.state === 'error') banner('The check stopped with an error: ' + (j.error || '') + '. See the run log.', true);
    else if (j.state === 'cancelled') banner('Cancelled.');
  };
  tick();
}
function onCaseEvent(ev) {
  if (ev.type === 'log') log(ev.msg);
  if (ev.type === 'depth') log(`    depth ${ev.D}: ${ev.ados.toLocaleString()} ADOs, ${ev.seconds} s`);
  if (ev.type === 'result') { S.results[ev.id] = ev; log(`${ev.id}: true ${fmt(ev.true)} (unc ${fmt(ev.unc)}), B ${fmt(ev.B)} → ${ev.valid ? 'VALID' : 'VIOLATION'}${ev.agrees_with_record === false ? ', DIFFERS from the record' : ''}`); table(); }
  if (ev.type === 'summary') banner(`Done on this computer: ${ev.cases} case(s), <b>${ev.violations} violation(s)</b>, ${ev.useful} useful, ${ev.record_disagreements} disagreement(s) with our recorded truth.`, ev.violations > 0 || ev.record_disagreements > 0);
}
$('#cancel').onclick = () => S.job && fetch('api/cancel/' + S.job, { method: 'POST', body: '{}' });

/* ---------- detail ---------- */
function detail(id) {
  const c = D.cases.find(x => x.id === id), r = S.results[id], b = c.bath;
  const kv = [['Set', c.suite], ['Bath', `${b.kind}, λ ${fmt(b.lam)}, γ ${fmt(b.gamma)}, T ${fmt(b.T)}, ${b.matsubara_terms} Matsubara terms`], ['System', `ε ${fmt(c.eps)}, Δ ${fmt(c.Delta)}`],
    ['Observable, time, depth', `${c.observable} at t = ${c.t}, truncated at N = ${c.N}`], ['Bound B', fmt(c.certified_bound)],
    ['Recorded true error', c.recorded ? `${fmt(c.recorded.true)} (reference uncertainty ${fmt(c.recorded.unc)})` : 'not recorded: compute it in Live mode'],
    ['Source', c.recorded ? c.recorded.source : '–'], ['Status', pill(status(c, r))],
    ['Your check', r ? (r.replayed ? 'replayed record' : r.error || `true ${fmt(r.true)}, reference depths ${r.ref_depths}, ${r.seconds} s`) : 'not run'],
    ['Reproduce from a terminal', `<code>python verifier.py --ids ${c.id}</code>`]];
  $('#detail-body').innerHTML = `<h2>${c.id}</h2><dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  $('#detail').showModal();
}

/* ---------- your own system ---------- */
$('#own-form').onsubmit = async e => {
  e.preventDefault();
  if (S.mode !== 'live') { const o = $('#own-out'); o.hidden = false; o.innerHTML = '<p>This needs <b>Live</b> mode: start the app with the start script, then switch to Live (top right).</p>'; return; }
  const p = Object.fromEntries(new FormData(e.target)); for (const k of ['lam', 'gamma', 'T', 'eps', 'Delta', 't', 'Dmax', 'tol']) p[k] = +p[k];
  try {
    const r = await fetch('api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'own', params: p, ladder: $('#ladder').value }) });
    const j = await r.json(); const o = $('#own-out'); o.hidden = false;
    if (!r.ok) { o.innerHTML = `<p class="banner bad">${j.error}</p>`; return; }
    o.innerHTML = '<p class="muted" id="own-prog">Running depths 1…' + p.Dmax + ' and the reference on this computer…</p>';
    startJob(j.job, 'Exploring your system…', ev => {
      if (ev.type === 'depth') { const pr = $('#own-prog'); if (pr) pr.textContent = `Depth ${ev.D} done (${ev.ados.toLocaleString()} ADOs, ${ev.seconds} s)…`; }
      if (ev.type === 'own') ownResult(ev, p);
    });
  } catch (err) { banner('Could not reach the local engine.', true); }
};
function ownResult(r, p) {
  const W = 640, H = 260, m = { l: 56, r: 14, t: 12, b: 36 }, rows = r.rows.filter(x => x.error > 0);
  const ys = rows.map(x => x.error).concat([r.tol]), lo = Math.floor(Math.log10(Math.min(...ys))), hi = Math.ceil(Math.log10(Math.max(...ys)));
  const X = d => m.l + (d - 1) / Math.max(1, p.Dmax - 1) * (W - m.l - m.r), Y = v => H - m.b - (Math.log10(v) - lo) / Math.max(1, hi - lo) * (H - m.t - m.b);
  let g = `<line class="ref10" x1="${m.l}" x2="${W - m.r}" y1="${Y(r.tol)}" y2="${Y(r.tol)}"/><text x="${W - m.r}" y="${Y(r.tol) - 5}" text-anchor="end">tolerance ${r.tol}</text>`;
  for (let e = lo; e <= hi; e++) g += `<text x="${m.l - 6}" y="${Y(10 ** e) + 4}" text-anchor="end">1e${e}</text>`;
  g += `<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${rows.map(x => X(x.D) + ',' + Y(x.error)).join(' ')}"/>`;
  g += rows.map(x => `<circle cx="${X(x.D)}" cy="${Y(x.error)}" r="4" fill="${x.D === r.stopA || x.D === r.stopB ? 'var(--bad)' : 'var(--accent)'}"><title>D=${x.D}: true error ${fmt(x.error)}</title></circle><text x="${X(x.D)}" y="${H - m.b + 16}" text-anchor="middle">${x.D}</text>`).join('');
  g += `<text x="${(m.l + W) / 2}" y="${H - 4}" text-anchor="middle">hierarchy depth D</text>`;
  const say = (n, D, err) => D == null ? `Rule ${n} never stopped up to depth ${p.Dmax}.` : `Rule ${n} stops at <b>D = ${D}</b>, where the true error is <b>${fmt(err)}</b>` + (err > r.tol ? ` — <b style="color:var(--bad)">${fmt(err / r.tol)}× the tolerance: the rule was fooled.</b>` : ' — below the tolerance: the rule was right here.');
  $('#own-out').innerHTML = `<h2>Your system: true error at each depth</h2><div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="True error against depth">${g}</svg></div>
    <p>${say('A (stop when two consecutive depths agree within the tolerance)', r.stopA, r.errA)}</p><p>${say('B (stop when depths two apart agree)', r.stopB, r.errB)}</p>
    <p class="muted">Reference: depths ${r.ref_depths.join(', ')}, uncertainty ${fmt(r.unc)}. Exponents rebuilt from textbook formulas (verifier.py, decompose). To test our bound blind on this system, send these parameters as in CHALLENGE.md.</p>`;
}

/* ---------- tamper test ---------- */
async function sha(text) {
  if (!(window.crypto && crypto.subtle)) return null;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function showHash() {
  const h = await sha(TEXT), ok = h === SHIPPED;
  $('#hash-now').textContent = h || 'This browser cannot compute SHA-256 here; use the terminal check in README.md ("Check the fingerprint yourself").';
  $('#hash-state').innerHTML = !h ? '' : ok ? `<span class="pill ok">matches the fingerprint shipped with this kit</span> <span class="muted">${SHIPPED.slice(0, 16)}…</span>`
    : `<span class="pill bad">DOES NOT MATCH</span> the shipped fingerprint ${SHIPPED.slice(0, 16)}…: this data was changed.`;
}
$('#tamper').onclick = async () => {
  if (S.tampered) return;
  const c = D.cases.filter(x => x.recorded && status(x) === 'useful').sort((a, b) => ratio(a) - ratio(b))[0];
  const at = TEXT.indexOf(`"id": "${c.id}"`), k = TEXT.indexOf('"certified_bound": ', at) + 19, end = TEXT.slice(k).search(/[,\n]/) + k;
  const newB = +TEXT.slice(k, end) * 0.4; S.tampered = { text: TEXT, id: c.id };
  TEXT = TEXT.slice(0, k) + String(newB) + TEXT.slice(end); D = JSON.parse(TEXT);
  const c2 = D.cases.find(x => x.id === c.id); await showHash(); refresh();
  $('#tamper-out').innerHTML = `Lowered the bound of <b>${c.id}</b> from ${fmt(c.certified_bound)} to ${fmt(c2.certified_bound)}. Two independent alarms: the fingerprint above no longer matches, and the bound is now below the true error (${fmt(c2.recorded.true)}), so the case shows ${pill(status(c2))} everywhere in the app.`;
};
$('#untamper').onclick = async () => { if (!S.tampered) return; TEXT = S.tampered.text; D = JSON.parse(TEXT); S.tampered = null; $('#tamper-out').textContent = 'Restored the original data.'; await showHash(); refresh(); };

/* ---------- scope ---------- */
$('#scope').innerHTML = `<h2>What this kit shows</h2><ul>
<li><b>Validity:</b> for every recorded instance the bound B is at least the true error, where the truth comes from a deeper QuTiP calculation that you can rerun here.</li>
<li><b>Tightness:</b> how often B is within 10× of the truth (the pre-registered "useful" bar).</li>
<li><b>The usual stopping rule fails:</b> "deepen until the answer stops changing" stops with errors far above its tolerance on these systems.</li>
<li><b>Independence:</b> the checker (verifier.py) uses only QuTiP and numpy. It does not import any of our code. The bath exponents are rebuilt from textbook formulas and match the stored ones to 5e-15.</li></ul>
<h2>What it does not show</h2><ul>
<li><b>How B is computed.</b> The method is withheld. It is fixed by the SHA-256 commitment in COMMITMENT.txt (2026-11-26), so it cannot change after the fact.</li>
<li><b>Other models.</b> Only one qubit coupled to one Drude–Lorentz or underdamped Brownian bath, with 3 Matsubara terms, t ≤ 10, λ 0.5–3, γ 0.1–2, T 0.1–2. Not multi-site excitonic models, and not AAA or Prony bath fits.</li>
<li><b>An exact truth.</b> The "true error" is measured against a deep numerical reference. Its uncertainty is reported, and a case counts as valid only if B ≥ true − uncertainty.</li>
<li><b>Tightness everywhere.</b> On some underdamped baths at low temperature and long times the bound stays valid but becomes loose (more than 10×).</li></ul>
<h2>Open items, stated plainly</h2><ul>
<li><b>NAIVE2 verdict.</b> It needs 105 useful instances out of 131. The last instance is still running on the HPC, and unfinished instances count as not useful.</li>
<li><b>Snapshot.</b> This kit's recorded set is a snapshot (see the Results tab). Rebuild it with tools/build_data.py after syncing the HPC results.</li>
<li><b>No outside run yet.</b> Nobody outside the authors has run this kit yet. That outside run is the point of it.</li>
<li><b>A rejected detector.</b> A separate pre-registered test of a cheap stopping detector (B5-P) failed its own criterion (missed 4 of 3,568 stops). It is reported as failed and is not part of this kit.</li></ul>`;

function refresh() { tiles(); chart(); table(); }
refresh(); showHash(); probe();
