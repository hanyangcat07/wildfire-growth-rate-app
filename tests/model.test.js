// Run: node tests/model.test.js
const M = require('../assets/model.js'), D = require('../assets/data.js');
let fail = 0;
const near = (n, got, want, tol) => { const ok = Math.abs(got - want) <= tol; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}: ${(+got).toFixed(3)} (expected ${want})`); };
const eq = (n, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}: ${got} (expected ${want})`); };
// EC with pore space 0.89 (Kim & Kim, 2010). Simulator values (pore space 0.71) x 0.71/0.89
[[6.0, 2.528], [15.9, 6.700], [34.2, 14.410]].forEach(([L, e]) => near(`firewood EC @${L}`, M.ecFrom(L, 33), e, 0.005));
near('barley worst @34.2', M.growth(M.ecFrom(34.2, 33), D.CROPS[0]), 67.95, 0.05);
near('wildfire ash EC hi (1:5)', D.ASH_EC.wildfire[1], 0.2256, 1e-4);
near('wildfire EC @34.2 (hi)', M.ecFrom(34.2, D.ASH_EC.wildfire[1]), 0.0985, 0.0005);
near('salty wildfire EC @34.2', M.ecFrom(34.2, 12.8), 5.589, 0.005);
near('frame 24 g -> Mg/ha', M.frameToLoad(24), 6.0, 1e-9);
near('pH slope per Mg/ha', M.PH_SLOPE, 0.2397, 0.0005);
const p = M.phPrediction(34.2, { mode: 'unknown' }); near('pH lo default', p.lo, 4.6, 1e-9); near('pH hi capped', p.hi, 4.6 + 0.2397 * 8.542, 0.005); eq('pH beyond flag', p.beyond, true);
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
// the model must agree with our tray experiment: no barley height difference at pH 5.67–7.78 (p = 0.47)
D.PH_MEAS.ph.forEach((p, i) => near(`barley growth at tray pH ${p} (load ${D.PH_MEAS.loads[i]})`, Math.min(M.growth(M.ecFrom(D.PH_MEAS.loads[i], 33), C('barley')), 100 * M.phSuit(p, C('barley'))), 100, 1e-9));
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
const ab = M.assess(C('barley'), 15.9, after(5.0), 'loam', 'wildfire'); near('barley now @pH5.0', ab.g.now.lo, 0, 1e-9); near('barley after lime', ab.g.after.lo, 100, 1e-9); eq('barley verdict', ab.verdict, 'fix'); eq('barley action', ab.plan.action, 'lime');
const ar = M.assess(C('rye'), 15.9, after(5.75), 'loam', 'wildfire'); eq('rye at 5.75 action', ar.plan.action, 'none'); eq('rye at 5.75 verdict', ar.verdict, 'yes');
const as = M.assess(C('stdwg'), 34.2, after(6.0), 'loam', 'firewood'); near('stdwg firewood after', as.g.after.lo, 55.47, 0.05); eq('stdwg firewood verdict', as.verdict, 'maybe');
const ac = M.assess(C('stdwg'), 6.0, after(8.8), 'loam', 'wildfire'); eq('stdwg 8.8 sulfur capped', ac.plan.sulfur.capped, true); near('stdwg after capped sulfur', ac.g.after.lo, 40, 1e-6);
const am = M.assess(C('rye'), 15.9, { lo: 4.6, hi: 6.6, mode: 'unknown' }, 'loam', 'wildfire'); eq('rye range spans both sides', am.plan.action, 'measure');
// our experiment only: which test had at least as much ash as the ground
const ev = L => M.ourEvidence(L);
eq('evidence low severity (6.0) = trays', ev(6.0).kind, 'tray');
near('evidence low severity pH rise', ev(6.0).phRise, 0.2397 * 6.0, 0.005);
eq('evidence 8.5 (frame 34 g) = trays', ev(M.frameToLoad(34)).kind, 'tray');
eq('evidence 8.5 pH not beyond', ev(M.frameToLoad(34)).phBeyond, false);
eq('evidence medium (15.9) = pot 15.9, same', `${ev(15.9).kind} ${ev(15.9).pot.load} ${ev(15.9).same}`, 'pot 15.9 true');
eq('evidence 12 = pot 15.9, not same', `${ev(12).kind} ${ev(12).pot.load} ${ev(12).same}`, 'pot 15.9 false');
eq('evidence high (34.2) = pot 34.2', `${ev(34.2).kind} ${ev(34.2).pot.sprouted}/3`, 'pot 1/3');
eq('evidence 50 = beyond', ev(50).kind, 'beyond');
eq('evidence pH rise capped beyond trays', ev(34.2).phBeyond, true);
eq('our pH range', M.OUR_PH.join('–'), '5.67–7.78');
eq('our pH 5.6 is at the edge', M.ourPhStatus(5.6), 'edge'); eq('our pH 5.5 is low', M.ourPhStatus(5.5), 'low'); eq('our pH 6.5 is in', M.ourPhStatus(6.5), 'in'); eq('our pH 7.9 is high', M.ourPhStatus(7.9), 'high');
eq('tray CI contains each estimate', D.TEAM.trays.rel.every((v, i) => !D.TEAM.trays.ci[i] || (D.TEAM.trays.ci[i][0] < v && v < D.TEAM.trays.ci[i][1])), true);
const r = M.rank(34.2, { lo: 4.6, hi: 6.65, mode: 'unknown' }, 'loam', 'wildfire');
console.log('rank @34.2, pH 4.6–6.65:', r.map(x => `${x.crop.id}:${x.verdict} now ${Math.round(x.g.now.lo)}–${Math.round(x.g.now.hi)} after ${Math.round(x.g.after.lo)} ${x.plan.action}`).join('\n  '));
console.log(fail ? `\n${fail} FAILED` : '\nall checks passed'); process.exit(fail ? 1 : 0);
