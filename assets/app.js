/* Post-Fire Planting Guide — one task per screen. */
(function () {
  'use strict';
  const D = window.PFG_DATA, M = window.PFG_MODEL, T = window.PFG_T;
  const $ = s => document.querySelector(s);

  const state = { cropTab: 'all', lang: 'en', screen: 'intro', mode: 'test', answers: {}, frameG: null, phmode: null, phVal: null, texture: null, cmp: null, sheet: null };
  state.theme = 'system';
  try { const m = localStorage.getItem('pfg-theme'); if (m === 'light' || m === 'dark') state.theme = m; } catch (e) { /* follows the device */ }
  // English by default; a language the person picked with the language button is kept.
  try { const s = localStorage.getItem('pfg-lang'); if (s === 'ko' || s === 'en') state.lang = s; } catch (e) { /* storage blocked: stay in English */ }

  // ---------- helpers ----------
  const t = (k, v) => { const e = T[k]; let s = e ? (e[state.lang] || e.ko) : k; if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]); return s; };
  const L = v => (v && typeof v === 'object') ? (v[state.lang] || v.ko) : v;
  const fx = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);
  const pct = v => String(Math.round(v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const batchim = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
  const cropName = c => state.lang === 'ko' ? c.ko : c.en;
  const VKEY = { yes: 'vYes', fix: 'vFix', maybe: 'vMaybe', no: 'vNo' };
  const same = r => Math.round(r.lo) === Math.round(r.hi);
  const rangeTxt = r => same(r) ? `${pct(r.lo)}%` : `${pct(r.lo)}–${pct(r.hi)}%`;
  const r10 = v => Math.round(v / 10) * 10;
  const limeText = lp => { const lo = r10(lp.gMin), hi = r10(lp.gMax); return lo < 5 ? t('gramsUpTo', { b: hi }) : lo === hi ? `${hi} g` : t('gramsRange', { a: lo, b: hi }); };
  const ph1 = v => fx(v, 1);
  const phValid = v => isFinite(v) && v >= 3 && v <= 11;
  const num = s => parseFloat(String(s).replace(',', '.'));

  // ---------- icons (one per option row, 36 px) ----------
  const ICON = {
    tree: '<svg viewBox="0 0 48 48"><path d="M24 6c-7 0-12 5-12 11 0 5 3 8 7 9v14h10V26c4-1 7-4 7-9 0-6-5-11-12-11z" fill="#3f8f45"/><rect x="21" y="26" width="6" height="16" fill="#7b5a43"/></svg>',
    field: '<svg viewBox="0 0 48 48"><rect x="4" y="34" width="40" height="8" rx="2" fill="#7b5a43"/><path d="M10 34c0-6 2-10 2-14M18 34c0-5-2-9-3-12M26 34c0-7 2-11 3-15M34 34c0-5-1-8-3-11M40 34c0-4 1-7 2-9" stroke="#3f8f45" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    green: '<svg viewBox="0 0 48 48"><circle cx="24" cy="17" r="12" fill="#3f8f45"/><rect x="21" y="26" width="6" height="16" fill="#6b5040"/></svg>',
    scorched: '<svg viewBox="0 0 48 48"><circle cx="24" cy="17" r="12" fill="#b07a3c"/><rect x="21" y="26" width="6" height="16" fill="#4a3f38"/></svg>',
    consumed: '<svg viewBox="0 0 48 48"><path d="M24 42V12M24 22l-8-8M24 18l7-7M24 28l-6-4M24 26l7-5" stroke="#6a625c" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    litter: '<svg viewBox="0 0 48 48"><rect x="4" y="36" width="40" height="6" rx="2" fill="#6a625c"/><path d="M8 36l3-5 3 5M18 36l2-4 2 4M30 36l3-5 3 5" stroke="#d07a2c" stroke-width="2.5" fill="none"/><circle cx="24" cy="15" r="9" fill="#3f8f45"/><rect x="22" y="22" width="4" height="14" fill="#6b5040"/></svg>',
    shrub: '<svg viewBox="0 0 48 48"><rect x="4" y="36" width="40" height="6" rx="2" fill="#6a625c"/><path d="M10 36c0-8 4-14 8-16M38 36c0-8-4-14-8-16" stroke="#d07a2c" stroke-width="3" fill="none"/><circle cx="24" cy="12" r="8" fill="#3f8f45"/><rect x="22" y="18" width="4" height="18" fill="#6b5040"/></svg>',
  };
  const CHECK = '<svg class="opt-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- inputs ----------
  function currentLoad() {
    if (state.mode === 'measure') return state.frameG > 0 ? { load: M.frameToLoad(state.frameG), source: 'measure' } : null;
    const r = M.severityFromAnswers(state.answers);
    return r ? { load: D.SEVERITY[r.cls].load, cls: r.cls, basis: r.basis, source: 'test' } : null;
  }
  function currentPH() {
    if ((state.phmode === 'after' || state.phmode === 'before') && phValid(state.phVal)) return { mode: state.phmode, value: state.phVal };
    return { mode: 'unknown' };
  }
  // a screen deep in the flow needs the earlier answers
  function valid(s) {
    const a = state.answers;
    switch (s) {
      case 'canopy': return a.trees === 'yes';
      case 'under': return a.trees === 'yes' && a.canopy === 'green';
      case 'ash': return a.trees === 'no';
      case 'severity': case 'ph': return !!currentLoad();
      case 'texture': return !!currentLoad() && !!state.phmode;
      case 'result': return !!currentLoad() && !!state.phmode && !!state.texture;
      default: return true;
    }
  }

  // ---------- navigation (browser back works, also on Android) ----------
  const PROGRESS = { trees: 1, canopy: 2, ash: 2, weigh: 2, under: 3, severity: 4, ph: 5, texture: 6 };
  let lock = false, pendingCompare = false;
  function go(s) { if (lock) return; lock = true; state.screen = s; history.pushState({ s }, ''); render(true); lock = false; }
  window.addEventListener('popstate', e => {
    const st = e.state || { s: 'intro' };
    if (state.sheet) {
      hideSheet();
      if (st.s === state.screen && !st.sheet) { if (pendingCompare) { pendingCompare = false; showCompare(); } return; }
    }
    if (st.sheet) { history.back(); return; }
    state.screen = valid(st.s) ? st.s : 'intro';
    render(true);
  });
  $('#backBtn').addEventListener('click', () => history.back());

  let ctaAction = null;
  function setCTA(label, enabled, action) {
    const c = $('#cta');
    if (!label) { c.hidden = true; ctaAction = null; return; }
    c.hidden = false; c.classList.toggle('grey', state.screen === 'result');
    const b = $('#ctaBtn'); b.textContent = label; b.disabled = !enabled; ctaAction = action;
  }
  $('#ctaBtn').addEventListener('click', () => { if (ctaAction && !$('#ctaBtn').disabled) ctaAction(); });

  // ---------- building blocks ----------
  const optBtn = (name, it, on) => `<button type="button" class="opt${on ? ' on' : ''}" data-opt="${name}" data-val="${it.v}" aria-pressed="${!!on}">` +
    (it.icon ? `<span class="opt-ic" aria-hidden="true">${it.icon}</span>` : '') + (it.sw ? `<span class="opt-sw" style="background:${it.sw}" aria-hidden="true"></span>` : '') +
    `<span class="opt-tx"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${CHECK}</button>`;
  const optList = (name, items, sel) => `<div class="opts">${items.map(it => optBtn(name, it, sel === it.v)).join('')}</div>`;
  const title = s => `<h1 class="title" tabindex="-1">${esc(s)}</h1>`;
  const linkBtn = (key, to) => `<button type="button" class="text-link" data-go="${to}">${esc(t(key))}${CHEV}</button>`;

  function apply(name, val) {
    const a = state.answers;
    switch (name) {
      case 'trees': state.mode = 'test'; a.trees = val; delete a.canopy; delete a.under; delete a.ash; return val === 'yes' ? 'canopy' : 'ash';
      case 'canopy': a.canopy = val; delete a.under; return val === 'green' ? 'under' : 'severity';
      case 'under': a.under = val; return 'severity';
      case 'ash': a.ash = val; return 'severity';
      case 'ph':
        state.phmode = val;
        if (val === 'unknown') { state.phVal = null; return 'texture'; }
        render(false); const inp = $('#phIn'); if (inp) inp.focus();
        return null;
      case 'texture': state.texture = val; return 'result';
    }
    return null;
  }

  // ---------- drawn plants: the one graphic that carries the result ----------
  const PG = { ground: 150, max: 112, trayH: 34 };
  const BLADES = [[-15, .7, -24], [-10, .88, -13], [-5, 1, -4], [0, .93, 5], [5, .8, 14], [10, .64, 24], [-2, .52, -11]];
  const mix = (c1, c2, k) => '#' + [0, 2, 4].map(i => Math.round(parseInt(c1.substr(i + 1, 2), 16) * (1 - k) + parseInt(c2.substr(i + 1, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const leafColour = f => mix('#b59f3e', '#3b8a42', Math.max(0, Math.min(1, (f - 0.15) / 0.75)));
  function bladePaths(frac, base, attrs) {
    const h0 = PG.max * frac; if (h0 < 0.6) return '';
    const w = 2 + 1.4 * frac;
    return BLADES.map(([dx, rh, lean]) => {
      const h = h0 * rh, x = 80 + dx, l = lean * frac;
      return `<path d="M${(x - w).toFixed(1)},${base} Q${(x - w + l * 0.2).toFixed(1)},${(base - h * 0.55).toFixed(1)} ${(x + l).toFixed(1)},${(base - h).toFixed(1)} Q${(x + w + l * 0.3).toFixed(1)},${(base - h * 0.5).toFixed(1)} ${(x + w).toFixed(1)},${base}Z" ${attrs}/>`;
    }).join('');
  }
  // ---------- severity scale: where this ground sits among the three classes (Santín et al., 2015) ----------
  function sevScaleHTML(load, lvl) {
    const max = 40, pos = v => `${(100 * Math.min(v, max) / max).toFixed(1)}%`;
    const cls = [['low', 'sevLow'], ['mid', 'sevMid'], ['high', 'sevHigh']].map(([k, n]) => ({ k, n, v: D.SEVERITY[k].load }));
    return `<div class="scale" role="img" aria-label="${esc(t('sevScaleAria', { load: fx(load, 1) }))}">
      <div class="scale-pin" style="left:${pos(load)}"><span>${esc(t('our_here'))} ${fx(load, 1)}${load > max ? '+' : ''}</span></div>
      <div class="scale-track"><i style="width:${pos(load)}"></i>${cls.map(c => `<b class="scale-tick" style="left:${pos(c.v)}"></b>`).join('')}<em class="scale-dot" style="left:${pos(load)}"></em></div>
      <div class="scale-labels">${cls.map(c => `<span style="left:${pos(c.v)}" class="${c.k === lvl ? 'on' : ''}">${esc(t(c.n))}<small>${fx(c.v, 1)}</small></span>`).join('')}</div>
      <p class="scale-unit">Mg/ha</p></div>`;
  }

  // ---------- crop shapes for the before/after pots ----------
  // Drawing only. Traits follow the floras (see SOURCES, "작물 그림"): barley = 3 spikelets per node and awns longer
  // than the spike; bread wheat = thick spike, awns short or absent; durum = dense spike, very long awns; rye = slender
  // spike, short awns, often nodding when ripe, narrower leaves; tall wheatgrass = bunchgrass, stiff narrow green to
  // bluish leaves, long erect spike with spikelets spaced apart, awnless; crested wheatgrasses = bunchgrasses with
  // comb-like spikes (fairway: finer leaves, short broad spike tapering at the top; standard: longer, more oblong spike).
  // Height is scaled to each crop's own full size, so every crop at 100% reaches the same line.
  // culms: [base offset, relative height, lean]; head: len, half-width, awn length in px at full size
  const FORMS = {
    barley: { culms: [[-8, .93, -10], [-3, 1, -3], [3, .97, 4], [8, .9, 11]], basal: [[-7, -48], [-3, -24], [3, 26], [7, 50]], leafTop: .5, leafW: 3.3, curl: 62, culmLeaf: 2,
      head: { kind: 'barley', len: 16, w: 3.6, awn: 22 } },
    wheat: { culms: [[-8, .92, -9], [-3, 1, -3], [3, .97, 4], [8, .9, 10]], basal: [[-7, -46], [-3, -22], [3, 24], [7, 48]], leafTop: .5, leafW: 2.9, curl: 58, culmLeaf: 2,
      head: { kind: 'wheat', len: 20, w: 3.8, awn: 5 } },
    durum: { culms: [[-7, .93, -8], [-2, 1, -2], [3, .97, 4], [8, .91, 9]], basal: [[-7, -44], [-3, -20], [3, 22], [7, 46]], leafTop: .5, leafW: 3.4, curl: 52, culmLeaf: 2,
      head: { kind: 'durum', len: 15, w: 3.8, awn: 28 } },
    rye: { culms: [[-8, .94, -9], [-3, 1, -4], [2, .98, 3], [7, .95, 8], [11, .88, 13]], basal: [[-7, -50], [-3, -26], [3, 28], [7, 52]], leafTop: .45, leafW: 2.1, curl: 66, culmLeaf: 2,
      head: { kind: 'rye', len: 21, w: 2.4, awn: 7, nod: 38 } },
    tallwg: { bunch: true, green: '#4c8a79', culms: [[-6, .92, -7], [-3, 1, -3], [0, .96, 1], [3, .99, 4], [6, .9, 8]],
      basal: [[-8, -30], [-6, -20], [-4, -12], [-2, -5], [0, 2], [2, 8], [4, 15], [6, 22], [8, 32]], leafTop: .62, leafW: 1.9, curl: 20, culmLeaf: 0,
      head: { kind: 'sparse', len: 32, w: 2.3, awn: 0 } },
    fairwg: { bunch: true, culms: [[-6, .9, -12], [-3, .97, -5], [0, 1, 0], [3, .96, 6], [6, .9, 12]],
      basal: [[-9, -46], [-7, -36], [-5, -26], [-3, -16], [-1, -7], [1, 4], [3, 13], [5, 23], [7, 33], [9, 44]], leafTop: .4, leafW: 1.05, curl: 34, culmLeaf: 0,
      head: { kind: 'comb', len: 13, w: 4.3, awn: 0, taper: .8 } },
    stdwg: { bunch: true, culms: [[-6, .91, -10], [-2, 1, -3], [2, .97, 4], [6, .9, 11]],
      basal: [[-8, -40], [-6, -30], [-3, -19], [-1, -8], [1, 4], [3, 15], [6, 27], [8, 38]], leafTop: .48, leafW: 1.5, curl: 30, culmLeaf: 0,
      head: { kind: 'comb', len: 17, w: 3.5, awn: 0, taper: .3 } },
  };
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const rad = a => a * Math.PI / 180, f1 = v => v.toFixed(1);
  // one tapered leaf blade starting at (x, y), leaving at angle a (degrees from vertical) and bending by curl
  function blade(x, y, len, a, curl, w, attrs) {
    if (len < 0.8) return '';
    const s0 = Math.sin(rad(a)), c0 = Math.cos(rad(a)), s1 = Math.sin(rad(a + curl)), c1 = Math.cos(rad(a + curl));
    const cx = x + len * 0.62 * s0, cy = y - len * 0.62 * c0, tx = cx + len * 0.5 * s1, ty = cy - len * 0.5 * c1;
    const nx = c0 * w, ny = s0 * w;   // perpendicular to the leaving direction
    return `<path d="M${f1(x - nx)},${f1(y - ny)} Q${f1(cx - nx * 0.55)},${f1(cy - ny * 0.55)} ${f1(tx)},${f1(ty)} Q${f1(cx + nx * 0.55)},${f1(cy + ny * 0.55)} ${f1(x + nx)},${f1(y + ny)}Z" ${attrs}/>`;
  }
  // a seed head drawn pointing up from (0, 0) in its own frame
  function headParts(h, k, ghost, fill) {
    const L = h.len * k, W = h.w * k, A = h.awn * k;
    if (L < 1.2) return '';
    if (ghost) return `<path d="M0,0 Q${f1(-W * 1.15)},${f1(-L * 0.5)} 0,${f1(-L)} Q${f1(W * 1.15)},${f1(-L * 0.5)} 0,0Z" class="ghost-p"/>`;
    const g = (x, y, rx, ry, rot) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})" fill="${fill}"/>`;
    const awn = (x, y, dx, len) => len > 0.6 ? `<path d="M${f1(x)},${f1(y)} L${f1(x + dx)},${f1(y - len)}" stroke="${fill}" stroke-width=".55" stroke-linecap="round"/>` : '';
    let s = `<path d="M0,0 V${f1(-L)}" stroke="${fill}" stroke-width=".8"/>`;
    if (h.kind === 'barley') {          // three grains at every node, all awned
      const n = Math.max(3, Math.round(L / 2.7)), st = L / n;
      for (let i = 0; i < n; i++) {
        const y = -(i + 0.55) * st;
        [-1, 0, 1].forEach(sd => { const x = sd * W * 0.72; s += g(x, y, W * 0.36, st * 0.62, sd * 14) + awn(x, y - st * 0.5, sd * A * 0.18, A * (0.9 + 0.1 * i / n)); });
      }
    } else if (h.kind === 'sparse') {   // tall wheatgrass: one spikelet per node, spaced apart, no awns
      const n = 7, st = L / n;
      for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, y = -(i + 0.6) * st; s += g(sd * W * 0.45, y, W * 0.42, st * 0.42, sd * 10); }
    } else if (h.kind === 'comb') {     // crested wheatgrass: spikelets spread like a comb
      const n = Math.max(4, Math.round(L / 1.5)), st = L / n;
      for (let i = 0; i < n; i++) {
        const y = -(i + 0.5) * st, taper = 1 - h.taper * Math.max(0, (i / (n - 1) - 0.35) / 0.65), len = W * taper;
        [-1, 1].forEach(sd => { s += g(sd * len * 0.42, y - len * 0.3, len * 0.5, st * 0.6, -sd * 40) + awn(sd * len * 0.8, y - len * 0.6, sd * A * 0.6, A); });
      }
    } else {                            // wheat, durum, rye: two rows of grains
      const dense = h.kind === 'durum' ? 2.1 : h.kind === 'rye' ? 2.6 : 2.8;
      const n = Math.max(4, Math.round(L / dense)), st = L / n, wheat = h.kind === 'wheat', plump = wheat ? 0.6 : 0.5;
      if (wheat) s += `<path d="M0,${f1(st * 0.2)} Q${f1(-W * 1.15)},${f1(-L * 0.45)} 0,${f1(-L * 1.02)} Q${f1(W * 1.15)},${f1(-L * 0.45)} 0,${f1(st * 0.2)}Z" fill="${fill}" opacity=".7"/>`;
      for (let i = 0; i < n; i++) {
        const sd = i % 2 ? 1 : -1, y = -(i + 0.55) * st, x = sd * W * (wheat ? 0.36 : 0.45);
        s += g(x, y, W * plump, st * (wheat ? 1.05 : 0.85), sd * 12);
        const al = h.kind === 'wheat' ? (i >= n - 3 ? A : A * 0.5) : A;
        s += awn(x, y - st * 0.6, sd * al * (h.kind === 'durum' ? 0.12 : 0.22), al);
      }
    }
    return s;
  }
  // a whole plant: s = size (growth fraction, 1 = reaches the 100% line), d = development (0 seedling → 1 heading)
  function plantSVG(id, s, d, base, ghost, tint) {
    const F = FORMS[id] || FORMS.barley, H = PG.max * s; if (H < 0.6) return '';
    const leaf = ghost ? 'class="ghost-p"' : `fill="${mix('#b59f3e', F.green || '#3b8a42', clamp01((tint - 0.15) / 0.75))}"`;
    const headFill = ghost ? '' : mix(mix('#b59f3e', F.green || '#3b8a42', clamp01((tint - 0.15) / 0.75)), '#d8cf7c', 0.35);
    const stemCol = ghost ? '' : mix('#8f8a3a', F.green || '#3b8a42', clamp01((tint - 0.15) / 0.75) * 0.85);
    const Lf = clamp01(d / 0.5), Cf = clamp01((d - 0.3) / 0.5), Hf = clamp01((d - 0.62) / 0.38);
    const wk = 0.65 + 0.35 * s, sz = 0.35 + 0.65 * s;
    let out = '';
    // leaves from the base
    F.basal.forEach(([dx, a], i) => {
      const len = H * F.leafTop * Lf * (0.82 + 0.18 * Math.cos(i * 1.7));
      out += blade(80 + dx * wk, base, len, a * (0.55 + 0.45 * Lf), F.curl * Math.sign(a || 1) * (0.4 + 0.6 * Lf), F.leafW * wk, leaf);
    });
    // stems with their leaves and heads
    if (Cf > 0) F.culms.forEach(([dx, rh, lean], j) => {
      const Lh = Math.min(F.head.len * sz, H * rh * 0.45), cl = (H * rh - Lh) * Cf;
      if (cl < 1) return;
      const x0 = 80 + dx * wk * 0.6, x1 = 80 + dx * wk + lean * s, y1 = base - cl, cx = (x0 + x1) / 2 - lean * 0.15 * s, cy = base - cl * 0.55;
      out += ghost ? `<path d="M${f1(x0)},${base} Q${f1(cx)},${f1(cy)} ${f1(x1)},${f1(y1)}" class="ghost-p"/>`
        : `<path d="M${f1(x0)},${base} Q${f1(cx)},${f1(cy)} ${f1(x1)},${f1(y1)}" fill="none" stroke="${stemCol}" stroke-width="${F.bunch ? 0.8 : 1.15}" stroke-linecap="round"/>`;
      for (let q = 0; q < F.culmLeaf; q++) {   // cereals carry leaves up the stem, alternating sides, nodes staggered
        const t = 0.26 + 0.05 * (j % 3) + q * 0.28, px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, py = (1 - t) * (1 - t) * base + 2 * (1 - t) * t * cy + t * t * y1;
        const side = lean < 0 ? -1 : 1;
        out += blade(px, py, H * 0.36 * (1 - t * 0.4) * Cf, side * 42, side * F.curl * 0.75, F.leafW * wk * 0.8, leaf);
      }
      if (Hf > 0) {
        const ang = Math.atan2(x1 - cx, cy - y1) * 180 / Math.PI + (F.head.nod || 0) * Hf * Math.sign(lean || 1) * 0.6;
        out += `<g transform="translate(${f1(x1)} ${f1(y1)}) rotate(${f1(ang)})">${headParts(F.head, sz * Hf, ghost, headFill)}</g>`;
      }
    });
    return out;
  }
  function potSVG(load, grains, withRef) {
    const ashT = 2 + 8 * Math.min(load, 34.2) / 34.2;   // drawing only: a thicker grey layer for more ash
    const top = +(PG.ground - ashT).toFixed(1), refY = top - PG.max;
    let specks = '';
    for (let i = 0; i < 16; i++) specks += `<circle cx="${18 + (i * 37) % 124}" cy="${(top + 1 + (i * 5) % Math.max(1, ashT)).toFixed(1)}" r="0.9" fill="#74766f"/>`;
    let g = '';
    if (grains) for (let i = 0; i < 18; i++) g += `<circle cx="${22 + (i * 47) % 116}" cy="${PG.ground + 6 + (i * 11) % 23}" r="2.1" fill="${grains[0]}" stroke="${grains[1]}" stroke-width=".7"/>`;
    const svg = (withRef ? `<line x1="4" x2="156" y1="${refY}" y2="${refY}" class="refline"/><text x="6" y="${refY - 4}" class="reftxt">100%</text>` : '') +
      `<g class="ghost-g"></g><rect x="12" y="${PG.ground}" width="136" height="${PG.trayH}" rx="8" fill="#6b4a35"/>${g}` +
      `<rect x="12" y="${top}" width="136" height="${ashT + 3}" rx="2" fill="#a6a8a2"/>${specks}` +
      `<ellipse cx="80" cy="${top + 0.5}" rx="4.2" ry="2.4" fill="#c4a061"/><g class="plant-g"></g>`;
    return { svg, base: top };
  }
  function homeArt() {
    const p = potSVG(6, null, false);
    return `<svg viewBox="0 20 160 168">${p.svg.replace('<g class="plant-g"></g>', bladePaths(0.92, p.base, `fill="${leafColour(1)}"`))}</svg>`;
  }

  // the team's experiment: four ash amounts per cell, barley of similar height
  function trayArt() {
    const doses = D.TEAM.trays.doses, ph = D.PH_MEAS.ph;
    const cell = (g, i) => {
      const ashT = g > 0 ? 4 + 14 * g / doses[doses.length - 1] : 0;   // drawing only: thicker grey layer for more ash
      const top = PG.ground - ashT;
      let specks = '';
      if (ashT) for (let k = 0; k < 10; k++) specks += `<circle cx="${20 + (k * 37) % 120}" cy="${(top + 2 + (k * 5) % Math.max(1, ashT - 2)).toFixed(1)}" r="1.4" fill="#74766f"/>`;
      const sway = [0.86, 0.8, 0.84, 0.88][i];
      return `<svg x="${i * 82}" y="0" width="74" height="91" viewBox="0 30 160 196">` +
        `<rect x="12" y="${PG.ground}" width="136" height="${PG.trayH}" rx="8" fill="#6b4a35"/>` +
        (ashT ? `<rect x="12" y="${top}" width="136" height="${ashT + 3}" rx="2" fill="#a6a8a2"/>${specks}` : '') +
        bladePaths(sway, +top.toFixed(1), `fill="${leafColour(1)}"`) + '</svg>' +
        `<text x="${i * 82 + 37}" y="108" text-anchor="middle" class="art-t">${fx(g, 2).replace(/\.?0+$/, '') || '0'} g</text>` +
        `<text x="${i * 82 + 37}" y="125" text-anchor="middle" class="art-s">pH ${fx(ph[i], 1)}</text>`;
    };
    return `<svg viewBox="0 0 320 132" role="img" aria-label="${esc(t('introArtLabel'))}">${doses.map(cell).join('')}</svg>`;
  }

  // ---------- our experiment graphics (measured values only) ----------
  const textW = s => [...s].reduce((w, ch) => w + (/[가-힣]/.test(ch) ? 11 : ch === ' ' ? 3.2 : 6.6), 0);   // 11 px semibold, rough
  function pill(cx, label, minX, maxX) {
    const w = textW(label) + 18, x = Math.max(minX, Math.min(maxX - w, cx - w / 2));
    return `<rect class="ch-pill" x="${x.toFixed(1)}" y="4" width="${w.toFixed(1)}" height="19" rx="9.5"/><text class="ch-pill-t" x="${(x + w / 2).toFixed(1)}" y="17.5" text-anchor="middle">${esc(label)}</text>`;
  }
  // tray test as barley seedlings: each dose is drawn at the chosen set's measured mean height (cm, one scale for both
  // sets); the dashed line is that set's no-ash height (100%). The grey ash band is drawing only. "Here" sits between
  // the neighbouring doses in proportion to the load (doses are evenly spaced; 0.87 is too close to 0 for a straight scale).
  const OT = { x0: 40, cw: 70, base: 128, pxPerCm: 12, sc: 0.42 };   // tallest mean, 7.16 cm, is 86 px
  const otX = i => OT.x0 + OT.cw / 2 + i * OT.cw;
  function seedTuft(cx, hcm) {
    const frac = hcm * OT.pxPerCm / (PG.max * OT.sc); if (frac <= 0) return '';
    return `<g transform="translate(${f1(cx - 80 * OT.sc)} ${f1(OT.base - PG.ground * OT.sc)}) scale(${OT.sc})">${bladePaths(frac, PG.ground, `fill="${leafColour(1)}"`)}</g>`;
  }
  function ourTrayArt(si, load, showHere) {
    const tr = D.TEAM.trays, X = tr.loads, st = tr.sets[si], doses = tr.doses, yRef = OT.base - st.h[0] * OT.pxPerCm;
    let s = `<line class="ch-ref" x1="${OT.x0}" x2="318" y1="${f1(yRef)}" y2="${f1(yRef)}"/><text class="ch-t" x="0" y="${f1(yRef + 4)}">100%</text>`;
    let mx = null;
    if (showHere) {
      const L = Math.min(load, X[X.length - 1]); let k = 0; while (k < X.length - 2 && L > X[k + 1]) k++;
      mx = otX(k) + OT.cw * clamp01((L - X[k]) / (X[k + 1] - X[k]));
      s += `<line class="ch-mark" x1="${f1(mx)}" x2="${f1(mx)}" y1="24" y2="${OT.base + 13}"/>`;
    }
    X.forEach((v, i) => {
      const cx = otX(i), ashT = doses[i] ? 1.5 + 5.5 * doses[i] / doses[doses.length - 1] : 0;
      s += `<rect x="${cx - 29}" y="${OT.base}" width="58" height="13" rx="3" fill="#6b4a35"/>` +
        (ashT ? `<rect x="${cx - 27}" y="${OT.base}" width="54" height="${f1(ashT)}" fill="#a6a8a2"/>` : '') +
        `<g class="ot-p" data-i="${i}"></g>` +
        `<text class="ch-v" x="${cx}" y="160" text-anchor="middle">${st.rel[i]}%</text>` +
        `<text class="ch-t" x="${cx}" y="176" text-anchor="middle">${fx(st.h[i], 2)} cm</text>` +
        `<text class="ch-t" x="${cx}" y="194" text-anchor="middle">${v ? fx(v, 2) : '0'}</text>`;
    });
    s += `<text class="ch-h" x="0" y="160">${esc(t('our_rowH'))}</text><text class="ch-h" x="0" y="194">${esc(t('our_rowA'))}</text>` +
      `<text class="ch-t" x="318" y="209" text-anchor="end">Mg/ha</text>` + (mx != null ? pill(mx, t('our_here'), OT.x0, 320) : '');
    return `<svg viewBox="0 0 320 214" role="img" aria-label="${esc(t('our_chartAria'))}">${s}</svg>`;
  }
  // the seedlings rise together at one speed and each stops at its measured mean, like the before/after pots
  const oa = { set: 0, raf: 0, played: false, io: null };
  const ourTop = () => Math.max(...D.TEAM.trays.sets[oa.set].h);
  function drawOur(level) {
    const st = D.TEAM.trays.sets[oa.set];
    document.querySelectorAll('#ourFig .ot-p').forEach(g => { const i = +g.dataset.i; g.innerHTML = seedTuft(otX(i), Math.min(st.h[i], level)); });
  }
  function playOur() {
    cancelAnimationFrame(oa.raf); oa.played = true;
    const top = ourTop();
    if (reduce()) { drawOur(top); return; }
    const dur = 500 + 1900 * top / 7.16, start = performance.now();
    const step = ts => {
      const k = Math.min(1, (ts - start) / dur);
      drawOur(top * (1 - Math.pow(1 - k, 3)));
      if (k < 1) oa.raf = requestAnimationFrame(step);
    };
    oa.raf = requestAnimationFrame(step);
  }
  const sownTxt = d => { const [m, day] = d.split('/'); return state.lang === 'ko' ? `${m}/${day} 심음` : `Sown ${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`; };

  const anim = { now: 0, after: 0, tNow: 0, tNowHi: 0, tAfter: 0, dev: 1, crop: 'barley', base: PG.ground, raf: 0, played: false, labels: null, io: null };
  function drawFrame(n, a) {
    const gn = $('#svgNow .plant-g'), ga = $('#svgAfter .plant-g'); if (!gn || !ga) return;
    // both pots develop at the same pace (seedling → heading); size stops at each pot's growth
    gn.innerHTML = plantSVG(anim.crop, n, anim.dev, anim.base, false, anim.tNow);
    ga.innerHTML = plantSVG(anim.crop, a, anim.dev, anim.base, false, anim.tAfter);
    $('#bigNow').textContent = `${Math.round(n * 100)}%`;
    $('#bigAfter').textContent = `${Math.round(a * 100)}%`;
  }
  function finishFrame() { if (!anim.labels || !$('#stage')) return; $('#bigNow').textContent = anim.labels.now; $('#bigAfter').textContent = anim.labels.after; $('#stage').classList.add('done'); }
  function play(fromZero) {
    cancelAnimationFrame(anim.raf);
    const stage = $('#stage'); if (!stage) return;
    anim.played = true;
    const tn = anim.tNow, ta = anim.tAfter;
    stage.classList.remove('done');
    if (reduce()) { anim.now = tn; anim.after = ta; anim.dev = 1; drawFrame(tn, ta); finishFrame(); return; }
    const n0 = fromZero ? 0 : anim.now, a0 = fromZero ? 0 : anim.after;
    const span = fromZero ? Math.max(tn, ta) : Math.max(Math.abs(tn - n0), Math.abs(ta - a0));
    const dur = fromZero ? 500 + 1900 * span : 200 + 800 * span, start = performance.now();
    const step = ts => {
      const k = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - k, 3);
      // from zero both plants rise at the same speed, so the one that stops early looks stunted
      if (fromZero) { const h = e * span; anim.now = Math.min(tn, h); anim.after = Math.min(ta, h); anim.dev = k; }
      else { anim.now = n0 + (tn - n0) * e; anim.after = a0 + (ta - a0) * e; anim.dev = 1; }
      drawFrame(anim.now, anim.after);
      if (k < 1) anim.raf = requestAnimationFrame(step); else finishFrame();
    };
    anim.raf = requestAnimationFrame(step);
  }

  // ---------- results ----------
  function compute() {
    const c = currentLoad(), ph = M.phPrediction(c.load, currentPH());
    const ranked = M.rank(c.load, ph, state.texture);
    if (!ranked.some(x => x.crop.id === state.cmp)) state.cmp = ranked[0].crop.id;
    return { c, ph, ev: M.ourEvidence(c.load), ec: M.ecFrom(c.load), ranked, sel: ranked.find(x => x.crop.id === state.cmp) };
  }
  const phRangeTxt = ph => ph.lo === ph.hi ? ph1(ph.lo) : `${ph1(ph.lo)}–${ph1(ph.hi)}${ph.beyond ? '+' : ''}`;
  const chipsHTML = list => `<div class="chips-meta">${list.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
  const kvHTML = (k, v, small) => `<div class="kv"><span>${esc(k)}</span><div>${esc(v)}${small ? `<small>${esc(small)}</small>` : ''}</div></div>`;

  // part 1: what our own experiment says about this ground (no literature values)
  function ourHeadHTML(R) {
    const tray = R.ev.kind === 'tray', v = { load: fx(R.c.load, 1), top: fx(R.ev.top, 2) };
    return `<div class="pills"><span class="pill hl">${esc(t('our_badge'))}</span></div>${title(t(tray ? 'our_tray_title' : 'our_beyond_title', v))}` +
      `<p class="desc">${esc(t(tray ? 'our_tray_desc' : 'our_beyond_desc', v))}</p>` +
      chipsHTML([R.c.cls ? t('sevName_' + R.c.cls) : t('sevMeasured'), `${fx(R.c.load, 1)} Mg/ha`]);
  }
  function ourPhText(E) {
    const show = x => { const d = Math.round(x * 100) / 100; return d % 1 === 0 ? d.toFixed(1) : String(d); };
    if (state.phmode === 'after' && phValid(state.phVal)) { const d = show(state.phVal); return t('our_phAfter_' + M.ourPhStatus(+d), { v: d }); }
    if (state.phmode === 'before' && phValid(state.phVal)) { const d = ph1(state.phVal + E.phRise); return t('our_phBefore_' + M.ourPhStatus(+d), { v: d }); }
    return t('our_phUnknown');
  }
  function ourCardHTML(R) {
    const E = R.ev, tray = E.kind === 'tray', S = D.TEAM.trays.sets, F = D.PH_FIT;
    const fig = `<div class="seg two" id="oset" role="group" aria-label="${esc(t('our_setPick'))}">` +
      S.map((st, j) => `<button type="button" data-oset="${j}" aria-pressed="${oa.set === j}">${esc(t('our_set', { n: st.id }))}<small>${esc(sownTxt(st.sown))}</small></button>`).join('') + '</div>' +
      `<figure class="ev-fig"><div id="ourFig">${ourTrayArt(oa.set, R.c.load, tray)}</div><figcaption>${esc(t('our_chartCap'))} ${esc(t('our_nNote', { n1: S[0].n.join(' · '), n2: S[1].n.join(' · ') }))}</figcaption></figure>`;
    const rows = [
      `<div class="kv"><span>${esc(t('our_kvStats'))}</span><div>${esc(t('our_kvStatsV'))}<small>${S.map(st => esc(t('our_statSet', { n: st.id, b: fx(st.slope, 3), p: fx(st.p, 3), kw: fx(st.kw, 3) }))).join('<br>')}</small></div></div>`,
      `<div class="kv"><span>${esc(t('our_kvSprout'))}</span><div>${S.map(st => esc(`${t('our_set', { n: st.id })}: ${st.sprouted.join(' · ')}`)).join('<br>')}<small>${esc(t('our_kvSproutS'))}</small></div></div>`,
      kvHTML(t('our_kvRise'), `+${fx(E.phRise, 1)}`, t('our_kvRiseNote', { a: fx(F.intercept, 2), b: fx(F.slope, 3), r2: fx(F.r2, 3), p: fx(F.p, 3) }) + (E.phBeyond ? `. ${t('phBeyond')}` : '')),
      kvHTML(t('our_kvPh'), M.OUR_PH.map(x => fx(x, 2)).join('–'), ourPhText(E)),
      kvHTML(t('our_kvCond'), t('our_condTray'), t('our_condTrayS')),
    ];
    return fig + `<div class="ev-rows">${rows.join('')}</div><p class="note">${esc(t('our_scope'))}</p>`;
  }

  // part 2: published data (other crops, salinity, lime and sulfur)
  function refHeadHTML(R) {
    const top = R.ranked[0], n = cropName(top.crop), b = batchim(n);
    const v = { name: n, nameIga: n + (b ? '이' : '가'), nameEulreul: n + (b ? '을' : '를'), now: rangeTxt(top.g.now), after: rangeTxt(top.g.after) };
    return `<div class="pills"><span class="pill ref">${esc(t('ref_badge'))}</span></div>` +
      `<h2 class="sub-title" id="refT">${esc(t('res_' + top.verdict, v))}</h2><p class="desc">${esc(t('res_' + top.verdict + 'Desc', v))}</p>` +
      `<p class="hint">${esc(t('ref_intro'))}</p>` + chipsHTML([`pH ${phRangeTxt(R.ph)}`]);
  }

  function fillCompare(R) {
    $('#cropSel').innerHTML = R.ranked.map(x => `<button type="button" aria-pressed="${x.crop.id === state.cmp}" data-cmp="${x.crop.id}">${esc(cropName(x.crop))}</button>`).join('');
    const row = $('#cropSel'), sb = row.querySelector('[aria-pressed="true"]');
    if (sb && (sb.offsetLeft < row.scrollLeft || sb.offsetLeft + sb.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = Math.max(0, sb.offsetLeft - 20);
    const a = R.sel, c = a.crop, p = a.plan, g = a.g, ph = R.ph;
    $('#capAfter').textContent = t({ none: 'cmpSame', lime: 'cmpLime', sulfur: 'cmpSulfur', measure: 'cmpFix' }[p.action]);
    $('#phNow').textContent = t('cmpPH', { v: phRangeTxt(ph) });
    let phA;
    if (p.action === 'none') phA = $('#phNow').textContent;
    else if (p.action === 'lime') phA = t('cmpPH', { v: ph1(p.target) });
    else if (p.action === 'sulfur' && (ph.mode === 'after' || p.sulfur.capped)) phA = t('cmpPH', { v: ph1(ph.hi - p.sulfur.steps) });
    else phA = t('cmpPH', { v: `${ph1(c.ph[0])}–${ph1(c.ph[1])}` });
    $('#phAfterV').textContent = phA;
    const grains = p.action === 'lime' ? ['#f7f5ee', '#b9b39f'] : p.action === 'sulfur' ? ['#e3c23c', '#b3901b'] : null;
    const pn = potSVG(R.c.load, null, true), pa = potSVG(R.c.load, grains, true);
    $('#svgNow').innerHTML = pn.svg; $('#svgAfter').innerHTML = pa.svg; anim.base = pn.base; anim.crop = c.id;
    anim.tNow = g.now.lo / 100; anim.tNowHi = g.now.hi / 100; anim.tAfter = g.after.lo / 100;
    anim.labels = { now: rangeTxt(g.now), after: rangeTxt(g.after) };
    const ranged = !same(g.now);
    $('#svgNow .ghost-g').innerHTML = ranged ? plantSVG(c.id, anim.tNowHi, 1, anim.base, true, 1) : '';
    $('#ghostL').hidden = !ranged;
    const dLo = g.after.lo - g.now.hi, dHi = g.after.lo - g.now.lo, d = $('#delta');
    if (p.action === 'none' || dHi < 0.5) d.hidden = true;
    else { d.hidden = false; d.textContent = ranged && dHi - dLo >= 1 ? t('cmpDeltaMax', { d: pct(dHi) }) : t('cmpDelta', { d: pct(dHi) }); }
    // what to do
    let main = '';
    if (p.action === 'none') main = t('todoNone');
    const tex = L(T.texName)[state.texture];
    if (p.action === 'lime') main = t('todoLime', { g: limeText(p), t: ph1(p.target), tex });
    if (p.action === 'sulfur') main = t('todoSulfur', { g: Math.round(p.sulfur.gPerM2), v: fx(p.sulfur.steps, 1), tex });
    if (p.action === 'measure') main = t('todoMeasure', { o1: ph1(c.ph[0]), o2: ph1(c.ph[1]), lime: `${r10(p.lime.gMax)} g`, s: Math.round(p.sulfur.gPerM2) });
    const extra = [];
    if (p.action === 'lime') extra.push(t('limeColour'));
    if (p.action === 'lime' && ph.mode !== 'after') extra.push(t('todoRange'));
    if (p.action === 'sulfur' && p.sulfur.capped) extra.push(t('sulfurCapped'));
    if (p.action === 'sulfur') extra.push(p.sulfur.seasons > 1 ? t('sulfurSplit', { n: p.sulfur.seasons }) : t('sulfurOne'));
    if (a.salt < 99.5) extra.push(t('todoSalt', { g: pct(a.salt) }));
    $('#todo').innerHTML = `<h3>${esc(t('todoTitle'))}</h3><p class="do">${esc(main)}</p>` + extra.map(x => `<p class="sm">${esc(x)}</p>`).join('');
  }

  const CROP_TABS = [['all', 'tabAll', () => true], ['good', 'tabGood', v => v === 'yes' || v === 'fix'], ['care', 'tabCare', v => v === 'maybe'], ['no', 'tabNo', v => v === 'no']];
  function cropTabsHTML(R) {
    return CROP_TABS.map(([k, n, f]) => { const c = R.ranked.filter(a => f(a.verdict)).length;
      return `<button type="button" data-ctab="${k}" aria-pressed="${state.cropTab === k}"${c ? '' : ' disabled'}>${esc(t(n))}<small>${c}</small></button>`; }).join('');
  }
  function cropsHTML(R) {
    const f = (CROP_TABS.find(x => x[0] === state.cropTab) || CROP_TABS[0])[2];
    return R.ranked.filter(a => f(a.verdict)).map(a => {
      const cr = a.crop, none = a.plan.action === 'none';
      const val = none ? `${rangeTxt(a.g.now)}` : `${rangeTxt(a.g.now)} → <em>${rangeTxt(a.g.after)}</em>`;
      return `<li><button type="button" class="row" data-crop="${cr.id}">
        <span class="row-main"><b>${esc(cropName(cr))}</b><span class="row-sub"><span class="badge ${a.verdict}">${esc(t(VKEY[a.verdict]))}</span>${esc(t(cr.use === 'grain' ? 'useGrain' : 'useCover'))}</span></span>
        <span class="row-val">${val}</span>${CHEV}</button></li>`;
    }).join('');
  }

  // land state as three tiles: ash load (wide), soil salinity, soil pH; the longer notes go under the tiles
  function summaryHTML(R) {
    const ec = R.ec, ph = R.ph, tile = (cls, label, value, unit, sub) =>
      `<div class="tile${cls}"><span class="tile-l">${esc(label)}</span><b class="tile-v">${value}${unit ? `<small>${unit}</small>` : ''}</b><span class="tile-s">${esc(sub)}</span></div>`;
    const phSub = ph.mode === 'after' ? t('phAfterNote') : t('tilePhS', { b: ph1(ph.base) });
    const notes = [t('ecNote'), ph.mode === 'after' ? '' : t('phRangeNote'), ph.beyond ? t('phBeyond') : ''].filter(Boolean);
    return `<div class="tiles">` +
      tile(' wide', t('sumLoad'), fx(R.c.load, 1), 'Mg/ha', R.c.cls ? t('sevName_' + R.c.cls) : t('sevMeasured')) +
      tile('', t('sumEC'), fx(ec, 2), 'dS/m', t('tileEcS')) +
      tile('', t('sumPH'), phRangeTxt(ph), '', phSub) +
      `</div><ul class="tile-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  }

  function updateResult(tween) {
    const R = compute();
    $('#refHead').innerHTML = refHeadHTML(R);
    fillCompare(R);
    if (!R.ranked.some(a => (CROP_TABS.find(x => x[0] === state.cropTab) || CROP_TABS[0])[2](a.verdict))) state.cropTab = 'all';
    $('#cropTabs').innerHTML = cropTabsHTML(R);
    $('#crops').innerHTML = cropsHTML(R);
    $('#summary').innerHTML = summaryHTML(R);
    if (anim.played) play(!tween); else { anim.now = anim.after = 0; drawFrame(0, 0); }
    return R;
  }
  function showCompare() {
    updateResult(false);
    const el = $('#compareCard'); if (el) el.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' });
    play(true);
  }

  // ---------- sheet (opens only when a crop row is tapped) ----------
  let lastFocus = null;
  function adviceList(a, ph) {
    const c = a.crop, p = a.plan, out = [], tex = L(T.texName)[state.texture];
    if (p.action === 'none') out.push(t('todoNone'));
    if (p.action === 'lime') { out.push(t('todoLime', { g: limeText(p), t: ph1(p.target), tex })); out.push(t('limeColour')); if (p.belowTable) out.push(t('limeBelow')); }
    if (p.action === 'sulfur') {
      if (p.sulfur.capped) out.push(t('sulfurCapped'));
      out.push(t('todoSulfur', { g: Math.round(p.sulfur.gPerM2), v: fx(p.sulfur.steps, 1), tex }));
      out.push(t('sulfurSurface'));
      out.push(p.sulfur.seasons > 1 ? t('sulfurSplit', { n: p.sulfur.seasons }) : t('sulfurOne'));
    }
    if (p.action === 'measure') out.push(t('todoMeasure', { o1: ph1(c.ph[0]), o2: ph1(c.ph[1]), lime: `${r10(p.lime.gMax)} g`, s: Math.round(p.sulfur.gPerM2) }));
    if ((p.action === 'lime' || p.action === 'sulfur') && ph.mode !== 'after') out.push(t('todoRange'));
    if (p.action !== 'none') out.push(t('soilTest'));
    return out;
  }
  function phText(a) {
    if (a.phWorst === 2) return t('phOk');
    if (a.phBest === 0) return t('phBad');
    if (a.tooLow && a.sLo < 2) return t('phLowW');
    if (a.tooHigh && a.sHi < 2) return t('phHighW');
    return t('phPart');
  }
  function renderSheet() {
    if (state.sheet.type === 'theme') { renderThemeSheet(); return; }
    const R = compute(), a = R.ranked.find(x => x.crop.id === state.sheet.id); if (!a) return;
    const cr = a.crop, none = a.plan.action === 'none';
    $('#sheetBody').innerHTML = `<h2 class="sheet-title" id="sheetTitle" tabindex="-1">${esc(cropName(cr))}</h2>
      <p class="sheet-sub">${esc(cr.sci)} · ${esc(t(cr.use === 'grain' ? 'useGrain' : 'useCover'))}</p>
      <span class="badge ${a.verdict} sheet-badge">${esc(t(VKEY[a.verdict]))}</span>
      <div class="duo"><div><small>${esc(t('gNow'))}</small><b>${rangeTxt(a.g.now)}</b></div><div class="${none ? '' : 'up'}"><small>${esc(t('gAfter'))}</small><b>${rangeTxt(a.g.after)}</b></div></div>
      <p class="ph-line"><span class="dot s${a.phWorst}"></span><span>${esc(phText(a))} · ${esc(t('phLine', { o1: ph1(cr.ph[0]), o2: ph1(cr.ph[1]), a1: ph1(cr.phAbs[0]), a2: ph1(cr.phAbs[1]) }))}</span></p>
      ${a.germRisk ? `<p class="caution">${esc(t('germW', { ec: fx(a.ec, 1) }))}</p>` : ''}
      <h3 class="sheet-h">${esc(t('todoTitle'))}</h3><ul class="bul">${adviceList(a, R.ph).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3 class="sheet-h">${esc(t('saltOnly'))}</h3><p class="small">${esc(t('saltOnlyV', { ec: fx(a.ec, 2), g: pct(a.salt) }))}</p>
      <h3 class="sheet-h">${esc(t('evTitle'))}</h3><span class="evtag ${cr.measured ? 'm' : 'l'}">${esc(t(cr.measured ? 'evMeasured' : 'evLit'))}</span>
      ${cr.measured ? `<p class="small">${esc(t('teamNote'))}</p><p class="small">${esc(t('barleyPh'))}</p><p class="small">${esc(t('barleyField'))}</p>` : ''}
      <p class="small">${esc(t('saltSrc', { a: fx(cr.a, 1), ec0: fx(cr.ec0, 1), src: cr.salt === 'FAO 29' ? 'Ayers & Westcot, 1985' : 'Maas, 1990' }))} ${esc(t(cr.phTeam ? 'phSrcBarley' : 'phSrc'))}.</p>`;
    $('#sheetClose').textContent = t('close');
    $('#sheetCompare').textContent = t('sheetCompare');
    $('#sheetCompare').hidden = false; $('#sheetActions').classList.remove('single');
  }
  // display mode: follow the device, or force light or dark
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const root = document.documentElement;
    if (state.theme === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', state.theme);
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m, i) => m.setAttribute('content', state.theme === 'system' ? (i === 0 ? '#ffffff' : '#17171c') : (state.theme === 'dark' ? '#17171c' : '#ffffff')));
  }
  function renderThemeSheet() {
    const m = t(sysDark.matches ? 'modeDark' : 'modeLight');
    $('#sheetBody').innerHTML = `<h2 class="sheet-title" id="sheetTitle" tabindex="-1">${esc(t('themeTitle'))}</h2>
      <div class="opts sheet-opts">${[
        { v: 'system', label: t('themeSystem'), sub: t('themeSystemSub', { m }) },
        { v: 'light', label: t('themeLight') },
        { v: 'dark', label: t('themeDark') },
      ].map(it => optBtn('theme', it, state.theme === it.v)).join('')}</div>`;
    $('#sheetClose').textContent = t('close');
    $('#sheetCompare').hidden = true; $('#sheetActions').classList.add('single');
  }
  $('#sheetBody').addEventListener('click', e => {
    const o = e.target.closest('[data-opt="theme"]'); if (!o) return;
    state.theme = o.dataset.val;
    try { if (state.theme === 'system') localStorage.removeItem('pfg-theme'); else localStorage.setItem('pfg-theme', state.theme); } catch (err) { /* this visit only */ }
    applyTheme(); renderThemeSheet();
    setTimeout(() => { if (state.sheet) history.back(); }, reduce() ? 0 : 180);
  });
  sysDark.addEventListener('change', () => { applyTheme(); if (state.sheet && state.sheet.type === 'theme') renderThemeSheet(); });
  $('#themeBtn').addEventListener('click', () => openSheet({ type: 'theme' }));
  function openSheet(sh) {
    if (state.sheet) return;
    lastFocus = document.activeElement;
    state.sheet = sh; renderSheet();
    $('#sheetWrap').hidden = false; document.body.style.overflow = 'hidden';
    history.pushState({ s: state.screen, sheet: true }, '');
    $('#sheetTitle').focus({ preventScroll: true });
  }
  function hideSheet() {
    state.sheet = null; $('#sheetWrap').hidden = true; document.body.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  $('#sheetWrap').addEventListener('click', e => { if (e.target.closest('[data-close]')) history.back(); });
  $('#sheetCompare').addEventListener('click', () => { state.cmp = state.sheet.id; pendingCompare = true; history.back(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.sheet) history.back(); });

  // ---------- screens ----------
  // English names as the team members spell them (given by the team, 2 Dec 2026)
  const TEAM_NAMES = [
    { ko: '안상현', en: 'Ahn Sanghyun' }, { ko: '오정효', en: 'Oh Junghyo' }, { ko: '이준우', en: 'Lee Junwoo' },
    { ko: '윤상철', en: 'Yun Sangcheol' }, { ko: '이현진', en: 'Lee Hyeonjin' }, { ko: '박지훈', en: 'Park Jihun' },
    { ko: '서한슬', en: 'Seo Hanseul' },
  ];
  const SCREENS = {
    intro(scr) {
      const facts = [['introQ', 'introQv'], ['introE', 'introEv'], ['introR', 'introRv'], ['introP', 'introPv']];
      scr.innerHTML = `<div class="pills"><span class="pill hl">${esc(t('introPillTeam'))}</span><span class="pill">${esc(t('introPillProto'))}</span></div>
        ${title(t('introTitle'))}<p class="desc">${esc(t('introDesc'))}</p>
        <figure class="exp-art">${trayArt()}<figcaption>${esc(t('introArt'))}</figcaption></figure>
        <dl class="facts">${facts.map(([k, v]) => `<div class="fact"><dt>${esc(t(k))}</dt><dd>${esc(t(v))}</dd></div>`).join('')}</dl>
        <section class="team" aria-labelledby="teamT"><h2 id="teamT">${esc(t('teamTitle'))}</h2><ul>${TEAM_NAMES.map(n => `<li lang="${state.lang}">${esc(n[state.lang] || n.ko)}</li>`).join('')}</ul></section>`;
      setCTA(t('introCta'), true, () => go('home'));
    },
    home(scr) {
      scr.innerHTML = `<div class="brand"><img src="icons/favicon.svg" alt="" width="32" height="32"><span>${esc(t('appName'))}</span></div>
        ${title(t('homeTitle'))}<p class="desc">${esc(t('homeDesc'))}</p>
        <div class="home-art" aria-hidden="true">${homeArt()}</div>
        <ul class="points"><li>${esc(t('homeP1'))}</li><li>${esc(t('homeP2'))}</li><li>${esc(t('homeP3'))}</li></ul>
        ${linkBtn('aboutLink', 'about')}
        <p class="foot">${esc(t('footShort'))}</p>`;
      setCTA(t('homeCta'), true, () => go('trees'));
    },
    trees(scr) {
      scr.innerHTML = title(t('qTrees')) + optList('trees', [{ v: 'yes', label: t('treesYes'), icon: ICON.tree }, { v: 'no', label: t('treesNo'), icon: ICON.field }], state.mode === 'test' ? state.answers.trees : null) + linkBtn('weighLink', 'weigh');
      setCTA(null);
    },
    canopy(scr) {
      scr.innerHTML = title(t('qCanopy')) + optList('canopy', [{ v: 'green', label: t('canGreen'), icon: ICON.green }, { v: 'scorched', label: t('canScorched'), icon: ICON.scorched }, { v: 'consumed', label: t('canConsumed'), icon: ICON.consumed }], state.answers.canopy);
      setCTA(null);
    },
    under(scr) {
      scr.innerHTML = title(t('qUnder')) + optList('under', [{ v: 'low', label: t('underLow'), sub: t('underLowSub'), icon: ICON.litter }, { v: 'tall', label: t('underTall'), sub: t('underTallSub'), icon: ICON.shrub }], state.answers.under);
      setCTA(null);
    },
    ash(scr) {
      scr.innerHTML = title(t('qAsh')) + optList('ash', [{ v: 'black', label: t('ashBlack'), sw: '#2b2b2b' }, { v: 'grey', label: t('ashGrey'), sw: '#8f918d' }, { v: 'white', label: t('ashWhite'), sw: '#ecebe6' }], state.answers.ash);
      setCTA(null);
    },
    weigh(scr) {
      scr.innerHTML = `${title(t('qWeigh'))}<p class="desc">${esc(t('weighDesc'))}</p>
        <div class="field"><label for="frameG">${esc(t('weighLabel'))}</label><div class="field-row"><input id="frameG" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${state.frameG != null ? state.frameG : ''}"><span class="unit">g</span></div><p class="hint" id="frameHint"></p></div>`;
      const inp = $('#frameG'), hint = $('#frameHint');
      const upd = () => {
        const v = num(inp.value), ok = isFinite(v) && v > 0;
        state.frameG = ok ? v : null;
        hint.textContent = ok ? `${fx(M.frameToLoad(v), 1)} Mg/ha` : (inp.value ? t('weighHint') : '');
        hint.classList.toggle('err', !!inp.value && !ok);
        setCTA(t('next'), ok, () => { state.mode = 'measure'; go('severity'); });
      };
      inp.addEventListener('input', upd); upd();
    },
    severity(scr) {
      const c = currentLoad(), lvl = c.cls;
      let h = title(t(c.source === 'measure' ? 'sevTitle_measure' : 'sevTitle_' + lvl)) +
        `<div class="big-num">${fx(c.load, 1)}<small>Mg/ha</small></div><p class="desc">${esc(t('sevDesc', { load: fx(c.load, 1) }))}</p>`;
      h += sevScaleHTML(c.load, lvl);
      if (c.basis === 'moderate') h += `<p class="note">${esc(t('sevBasisModerate'))}</p>`;
      if (c.basis === 'ash') h += `<p class="note">${esc(t('sevBasisAsh'))}</p>`;
      if (c.source === 'test') h += `<p class="hint">${esc(t('sevSrc'))}</p>`;
      scr.innerHTML = h;
      setCTA(t('next'), true, () => go('ph'));
    },
    ph(scr) {
      const items = [{ v: 'after', label: t('phAfter') }, { v: 'before', label: t('phBefore') }, { v: 'unknown', label: t('phUnknown') }];
      const field = `<div class="opt-field"><div class="field"><label for="phIn">${esc(t('phLabel'))}</label><div class="field-row"><input id="phIn" type="text" inputmode="decimal" autocomplete="off" placeholder="6.5" value="${state.phVal != null ? state.phVal : ''}"></div><p class="hint" id="phHint"></p></div></div>`;
      scr.innerHTML = `${title(t('qPh'))}<p class="desc">${esc(t('phDesc'))}</p><div class="opts">` +
        items.map(it => optBtn('ph', it, state.phmode === it.v) + (state.phmode === it.v && it.v !== 'unknown' ? field : '')).join('') + '</div>';
      const inp = $('#phIn');
      if (inp) {
        const hint = $('#phHint');
        const upd = () => {
          const v = num(inp.value), ok = phValid(v);
          state.phVal = ok ? v : null;
          hint.textContent = inp.value && !ok ? t('phHint') : ''; hint.classList.toggle('err', !!inp.value && !ok);
          setCTA(t('next'), ok, () => go('texture'));
        };
        inp.addEventListener('input', upd); upd();
      } else setCTA(null);
    },
    texture(scr) {
      scr.innerHTML = `${title(t('qTexture'))}<p class="desc">${esc(t('texDesc'))}</p>` +
        optList('texture', [{ v: 'sandy', label: t('texSandy'), sub: t('texSandySub') }, { v: 'loam', label: t('texLoam'), sub: t('texLoamSub') }, { v: 'clay', label: t('texClay'), sub: t('texClaySub') }], state.texture);
      setCTA(null);
    },
    result(scr) {
      const R0 = compute();
      scr.innerHTML = `<section class="res-head" id="ourHead">${ourHeadHTML(R0)}</section>
        <section class="card" id="ourCard" aria-label="${esc(t('our_cardLabel'))}">${ourCardHTML(R0)}</section>
        <section class="res-head ref" id="refHead" aria-labelledby="refT"></section>
        <section class="card" id="compareCard" aria-labelledby="cmpTitle">
          <h2 class="sec-title" id="cmpTitle">${esc(t('cmpTitle'))}</h2>
          <p class="sec-desc">${esc(t('cmpHint'))}</p>
          <div class="chips" id="cropSel" role="group" aria-label="${esc(t('cropLabel'))}"></div>
          <div class="stage" id="stage">
            <figure class="pot now"><figcaption>${esc(t('cmpNow'))}</figcaption><svg viewBox="0 0 160 196" id="svgNow" aria-hidden="true"></svg><div class="big" id="bigNow">0%</div><div class="phv" id="phNow"></div></figure>
            <figure class="pot after"><figcaption id="capAfter"></figcaption><svg viewBox="0 0 160 196" id="svgAfter" aria-hidden="true"></svg><div class="big" id="bigAfter">0%</div><div class="phv" id="phAfterV"></div><div class="delta" id="delta" hidden></div></figure>
          </div>
          <p class="legend"><span><span class="ref-sw"></span>${esc(t('cmpRef'))}</span><span id="ghostL" hidden><span class="ghost-sw"></span>${esc(t('cmpGhost'))}</span></p>
          <p class="legend-note">${esc(t('cmpShape'))}</p>
          <div class="todo" id="todo" aria-live="polite"></div>
          <button type="button" class="btn-text" id="replay">${esc(t('replay'))}</button>
        </section>
        <section class="card" aria-labelledby="cropsT"><h2 class="sec-title" id="cropsT">${esc(t('cropsTitle'))}</h2><p class="sec-desc">${esc(t('cropsHint'))}</p><div class="seg four" id="cropTabs" role="group" aria-label="${esc(t('tabLabel'))}"></div><ul class="rows" id="crops"></ul></section>
        <section class="card" aria-labelledby="sumT"><h2 class="sec-title" id="sumT">${esc(t('sumTitle'))}</h2><div id="summary"></div></section>
        <button type="button" class="link-row" data-go="about"><span>${esc(t('aboutLink'))}</span>${CHEV}</button>
        <div class="end"><button type="button" class="btn secondary" id="restart">${esc(t('restart'))}</button></div>
        <p class="foot">${esc(t('foot'))}</p>`;
      updateResult(false);
      if (oa.io) oa.io.disconnect();
      if (oa.played) drawOur(ourTop());
      else if ('IntersectionObserver' in window) {
        oa.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !oa.played) playOur(); }), { threshold: 0.5 });
        oa.io.observe($('#ourFig'));
      } else playOur();
      if (anim.io) anim.io.disconnect();
      if ('IntersectionObserver' in window) {
        anim.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !anim.played) play(true); }), { threshold: 0.4 });
        anim.io.observe($('#stage'));
      } else play(true);
      setCTA(null);
    },
    about(scr) {
      const how = ['how1', 'how2', 'how3', 'how4', 'howPH', 'howMin', 'howAfter', 'how5'], lims = ['lim1', 'lim2', 'lim3', 'lim4', 'lim5', 'lim6', 'lim7', 'lim8', 'lim9', 'lim10', 'lim11'];
      const acc = (open, head, count, body) => `<details class="acc"${open ? ' open' : ''}><summary><span>${esc(head)}</span><small>${esc(count)}</small>${CHEV}</summary><div class="acc-body">${body}</div></details>`;
      scr.innerHTML = title(t('aboutTitle')) + `<div class="accs">` +
        acc(true, t('howTitle'), t('accCount', { n: how.length }), `<ol>${how.map(k => `<li>${esc(t(k))}</li>`).join('')}</ol>`) +
        acc(false, t('limitsTitle'), t('accCount', { n: lims.length }), `<ul>${lims.map(k => `<li>${esc(t(k))}</li>`).join('')}</ul>`) +
        acc(false, t('sourcesTitle'), t('accCount', { n: D.SOURCES.length }), `<ul class="src">${D.SOURCES.map(s => `<li><b>${esc(L(s.item))}</b><span>${esc(L(s.value))}</span><i>${esc(L(s.src))}</i></li>`).join('')}</ul>`) +
        acc(false, t('refsTitle'), t('accCount', { n: D.REFERENCES.length }), `<ul class="refs">${D.REFERENCES.map(r => `<li>${r}</li>`).join('')}</ul>`) +
        `</div><p class="foot">${esc(t('foot'))}<br><b>${TEAM_NAMES.map(n => esc(n[state.lang] || n.ko)).join(', ')}</b></p>`;
      setCTA(null);
    },
  };

  function render(enter) {
    if (!valid(state.screen)) { state.screen = 'intro'; history.replaceState({ s: 'intro' }, ''); }
    const s = state.screen, scr = $('#screen');
    document.documentElement.lang = state.lang;
    document.title = t('appName');
    const lb = $('#langBtn'); lb.textContent = t('langBtn'); lb.setAttribute('lang', state.lang === 'ko' ? 'en' : 'ko'); lb.setAttribute('aria-label', t('langLabel'));
    $('#backLabel').textContent = t('back');
    $('#installBtn').textContent = t('install');
    $('#themeBtn').setAttribute('aria-label', t('themeBtn'));
    $('#backBtn').hidden = s === 'intro';
    $('.app').classList.toggle('on-grey', s === 'result');
    const p = PROGRESS[s]; $('#progress').hidden = !p; if (p) $('#progressBar').style.width = (p / 7 * 100) + '%';
    if (enter) { cancelAnimationFrame(anim.raf); anim.played = false; cancelAnimationFrame(oa.raf); oa.played = false; }
    SCREENS[s](scr);
    if (enter) {
      scr.classList.remove('enter'); void scr.offsetWidth; scr.classList.add('enter');
      window.scrollTo(0, 0);
      const h = scr.querySelector('.title'); if (h) h.focus({ preventScroll: true });
    }
    if (state.sheet) renderSheet();
  }

  // ---------- events on the current screen ----------
  $('#screen').addEventListener('click', e => {
    const o = e.target.closest('[data-opt]');
    if (o) {
      o.parentElement.querySelectorAll('.opt').forEach(b => { const on = b === o; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      const next = apply(o.dataset.opt, o.dataset.val);
      if (next) setTimeout(() => go(next), reduce() ? 0 : 200);
      return;
    }
    const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
    const cm = e.target.closest('[data-cmp]'); if (cm) { state.cmp = cm.dataset.cmp; updateResult(false); return; }
    const cr = e.target.closest('[data-crop]'); if (cr) { openSheet({ type: 'crop', id: cr.dataset.crop }); return; }
    if (e.target.closest('#replay')) { play(true); return; }
    const os = e.target.closest('[data-oset]');
    if (os) {
      oa.set = +os.dataset.oset;
      document.querySelectorAll('#oset [data-oset]').forEach(b => b.setAttribute('aria-pressed', b === os));
      const R = compute(); $('#ourFig').innerHTML = ourTrayArt(oa.set, R.c.load, R.ev.kind === 'tray');
      playOur(); return;
    }
    const ct = e.target.closest('[data-ctab]'); if (ct && !ct.disabled) { state.cropTab = ct.dataset.ctab; const R = compute(); $('#cropTabs').innerHTML = cropTabsHTML(R); $('#crops').innerHTML = cropsHTML(R); return; }
    if (e.target.closest('#restart')) { state.answers = {}; state.mode = 'test'; state.frameG = null; state.phmode = null; state.phVal = null; state.texture = null; state.cmp = null; go('trees'); }
  });
  $('#langBtn').addEventListener('click', () => {
    state.lang = state.lang === 'ko' ? 'en' : 'ko';
    try { localStorage.setItem('pfg-lang', state.lang); } catch (e) { /* language resets on reload */ }
    render(false);
  });

  // ---------- install (PWA) ----------
  let deferred = null;
  const toast = msg => { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.id); toast.id = setTimeout(() => { el.hidden = true; }, 4000); };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isIOS && !standalone) $('#installBtn').hidden = false;
  $('#installBtn').addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (e) { /* dismissed */ } deferred = null; $('#installBtn').hidden = true; }
    else if (isIOS) toast(t('iosInstall'));
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // When a new version takes over a page that an older version was serving, reload once to show it.
    const hadController = !!navigator.serviceWorker.controller; let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
    // updateViaCache 'none': always fetch sw.js itself from the server, so a new version is noticed right away
    // and ask for an update check on every open, so a new version arrives on the first visit after it is published
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { /* offline cache unavailable */ }); });
  }

  applyTheme();
  history.replaceState({ s: 'intro' }, '');
  render(false);
})();
