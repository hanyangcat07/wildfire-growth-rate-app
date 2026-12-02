// Run: node tests/model.test.js
const M = require('../assets/model.js'), D = require('../assets/data.js');
let fail = 0;
const near = (n, got, want, tol) => { const ok = Math.abs(got - want) <= tol; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}: ${(+got).toFixed(3)} (expected ${want})`); };
const eq = (n, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}: ${got} (expected ${want})`); };
// EC model of the team's final report (ash EC 33 dS/m, pore space 0.71, soil volume 50.9 cm³ in an 11.56 cm² cell)
near('ash EC', D.ASH_EC, 33, 1e-9); near('pore space', D.GEOM.porosity, 0.71, 1e-9);
[[0.1, 0.46], [0.4, 1.83], [0.9, 4.11]].forEach(([g, e]) => near(`report check: EC with ${g} g per cell`, M.ecFrom(g / D.CELL_AREA * 100), e, 0.005));
[0.1, 0.4, 0.9].forEach(g => near(`report check: barley growth with ${g} g per cell`, M.growth(M.ecFrom(g / D.CELL_AREA * 100), D.CROPS[0]), 100, 1e-9));
[[6.0, 3.17], [15.9, 8.40], [34.2, 18.06]].forEach(([L, e]) => near(`EC @${L} Mg/ha (poster simulation 3.2 / 8.4 / 18.1)`, M.ecFrom(L), e, 0.01));
near('barley worst @34.2', M.growth(M.ecFrom(34.2), D.CROPS[0]), 49.68, 0.05);
eq('tray loads (report)', D.PH_MEAS.loads.map(x => x.toFixed(2)).join(' / '), '0.00 / 0.87 / 3.46 / 7.79');
near('frame 24 g -> Mg/ha', M.frameToLoad(24), 6.0, 1e-9);
near('pH slope per Mg/ha (report 0.279)', M.PH_SLOPE, 0.279, 0.0005);
near('pH regression intercept (report 5.77)', D.PH_MEAS.ph.reduce((a, b) => a + b) / 4 - M.PH_SLOPE * D.PH_MEAS.loads.reduce((a, b) => a + b) / 4, 5.77, 0.005);
const p = M.phPrediction(34.2, { mode: 'unknown' }); near('pH lo default', p.lo, 4.6, 1e-9); near('pH hi capped', p.hi, 4.6 + M.PH_SLOPE * 7.785, 0.005); eq('pH beyond flag', p.beyond, true);
eq('severity green+low', M.severityFromAnswers({ trees: 'yes', canopy: 'green', under: 'low' }).cls, 'low');
eq('severity green+tall', M.severityFromAnswers({ trees: 'yes', canopy: 'green', under: 'tall' }).cls, 'mid');
eq('severity scorched', M.severityFromAnswers({ trees: 'yes', canopy: 'scorched' }).cls, 'mid');
eq('severity consumed', M.severityFromAnswers({ trees: 'yes', canopy: 'consumed' }).cls, 'high');
eq('severity white ash', M.severityFromAnswers({ trees: 'no', ash: 'white' }).cls, 'high');
const s = M.sulfurPlan(7.8, D.CROPS[3], 'loam'); eq('sulfur steps rye 7.8->6.0', s.steps, 2); near('sulfur g/m2 loam 2 units', s.gPerM2, 195.3, 0.1);
near('lb/1000ft2 -> g/m2', D.LB_PER_1000FT2_TO_G_PER_M2, 4.882, 0.001);
// pH response (Ecocrop plateau curve)
const C = id => D.CROPS.find(c => c.id === id);
near('phSuit barley 5.35 (half way down to its lower limit)', M.phSuit(5.35, C('barley')), 0.5, 1e-9);
near('phSuit barley 8.05 (half way down to its upper limit)', M.phSuit(8.05, C('barley')), 0.5, 1e-9);
// the model must agree with our tray experiment: no significant barley height difference at pH 5.67–7.78 (set 1 p = 0.443, set 2 p = 0.902)
D.PH_MEAS.ph.forEach((p, i) => near(`barley growth at tray pH ${p} (load ${D.PH_MEAS.loads[i].toFixed(2)})`, Math.min(M.growth(M.ecFrom(D.PH_MEAS.loads[i]), C('barley')), 100 * M.phSuit(p, C('barley'))), 100, 1e-9));
near('phSuit rye 4.6', M.phSuit(4.6, C('rye')), 0.1, 1e-9);
near('phSuit stdwg 6.75', M.phSuit(6.75, C('stdwg')), 0.5, 1e-9);
near('phSuit barley 7.0 (best range)', M.phSuit(7.0, C('barley')), 1, 1e-9);
near('phSuit wheat 5.75 (Ecocrop, unchanged)', M.phSuit(5.75, C('wheat')), 0.5, 1e-9);
const sr = M.phSuitRange(4.6, 6.65, C('rye')); near('phSuitRange rye min', sr.min, 0.1, 1e-9); near('phSuitRange rye max', sr.max, 1, 1e-9);
// lime (Ippolito & Bauder 2021): loam light 4.6 -> 6.5 = 5800 lb/acre
near('lb/acre -> g/m2', D.LB_PER_ACRE_TO_G_PER_M2, 0.11209, 1e-5);
near('lime loam light @4.6', M.limeToTarget(4.6, 'loam', 'light'), 5800, 1e-9);
const lb = M.limePlan(4.6, 4.6, C('barley'), 'loam'); near('lime barley target', lb.target, 6.5, 1e-9); near('lime barley g/m2 light', lb.gMin, 650.1, 0.1); near('lime barley g/m2 dark', lb.gMax, 851.8, 0.1);
const lr = M.limePlan(4.6, 4.6, C('rye'), 'loam'); near('lime rye target', lr.target, 5.75, 1e-9); near('lime rye g/m2 light', lr.gMin, 425.9, 0.1);
eq('lime below table flag @4.3', M.limePlan(4.3, 4.3, C('barley'), 'loam').belowTable, true);
// assessments
const after = v => ({ lo: v, hi: v, mode: 'after' });
const ab = M.assess(C('barley'), 15.9, after(5.0), 'loam'); near('barley now @pH5.0', ab.g.now.lo, 0, 1e-9); near('barley after lime (salt-limited at EC 8.4)', ab.g.after.lo, 98.01, 0.05); eq('barley verdict (germination EC > 4)', ab.verdict, 'maybe'); eq('barley action', ab.plan.action, 'lime');
const ar = M.assess(C('rye'), 15.9, after(5.75), 'loam'); eq('rye at 5.75 action', ar.plan.action, 'none'); eq('rye at 5.75 verdict', ar.verdict, 'yes');
const as = M.assess(C('stdwg'), 34.2, after(6.0), 'loam'); near('stdwg @34.2 after', as.g.after.lo, 40.57, 0.05); eq('stdwg @34.2 verdict', as.verdict, 'no');
const ac = M.assess(C('stdwg'), 6.0, after(8.8), 'loam'); eq('stdwg 8.8 sulfur capped', ac.plan.sulfur.capped, true); near('stdwg after capped sulfur', ac.g.after.lo, 40, 1e-6);
const am = M.assess(C('rye'), 15.9, { lo: 4.6, hi: 6.6, mode: 'unknown' }, 'loam'); eq('rye range spans both sides', am.plan.action, 'measure');
// our experiment only: is the ground inside the tested range (0–7.79 Mg/ha)?
const ev = L => M.ourEvidence(L);
eq('evidence low severity (6.0) = trays', ev(6.0).kind, 'tray');
near('evidence low severity pH rise', ev(6.0).phRise, M.PH_SLOPE * 6.0, 1e-9);
eq('evidence 24 g frame (6.0) = trays', ev(M.frameToLoad(24)).kind, 'tray');
eq('evidence 7.8 (frame 31.2 g) = trays', ev(M.frameToLoad(31.2)).kind, 'tray');
eq('evidence 7.8 pH not beyond', ev(M.frameToLoad(31.2)).phBeyond, false);
eq('evidence medium (15.9) = beyond', ev(15.9).kind, 'beyond');
eq('evidence high (34.2) = beyond', ev(34.2).kind, 'beyond');
eq('evidence pH rise capped beyond trays', ev(34.2).phBeyond, true);
eq('our pH range', M.OUR_PH.join('–'), '5.67–7.78');
eq('our pH 5.6 is at the edge', M.ourPhStatus(5.6), 'edge'); eq('our pH 5.5 is low', M.ourPhStatus(5.5), 'low'); eq('our pH 6.5 is in', M.ourPhStatus(6.5), 'in'); eq('our pH 7.9 is high', M.ourPhStatus(7.9), 'high');
D.TEAM.trays.sets.forEach(st => eq(`set ${st.id}: % of no ash matches heights`, st.h.map(h => Math.round(100 * h / st.h[0])).join(' / '), st.rel.join(' / ')));
eq('set n total = 46 plants', D.TEAM.trays.sets.reduce((a, st) => a + st.n.reduce((x, y) => x + y), 0), 46);
const r = M.rank(34.2, { lo: 4.6, hi: 6.65, mode: 'unknown' }, 'loam');
console.log('rank @34.2, pH 4.6–6.65:', r.map(x => `${x.crop.id}:${x.verdict} now ${Math.round(x.g.now.lo)}–${Math.round(x.g.now.hi)} after ${Math.round(x.g.after.lo)} ${x.plan.action}`).join('\n  '));
console.log(fail ? `\n${fail} FAILED` : '\nall checks passed'); process.exit(fail ? 1 : 0);
