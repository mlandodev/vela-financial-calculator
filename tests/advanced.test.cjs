const assert = require('node:assert/strict'),
  fs = require('node:fs');
const { working, question } = require('../dist/study.js');
const { extraModes, extraCalc, financialCalc, newModes } = new Function(
  fs.readFileSync('dist/methods.js', 'utf8') +
    '\n' +
    fs.readFileSync('dist/advanced.js', 'utf8') +
    ';return {extraModes,extraCalc,financialCalc,newModes}',
)();
const calc = require('../dist/finance.js');
let runs = 0;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
function run(key, changes = {}) {
  const d = { ...newModes[key].defaults, ...changes };
  const z = financialCalc(key, d);
  runs++;
  if (!z.error) {
    assert.ok(Number.isFinite(z.answer));
    assert.ok(z.rows.flat().every(Number.isFinite));
    assert.ok(z.sheet.flat().every(Number.isFinite));
    assert.ok(z.rows.length > 1);
    assert.ok(z.sheet.every((row) => row.length === z.heads.length));
    const lesson = working(key, d, z);
    assert.ok(lesson.steps.length > 1);
    assert.doesNotMatch(JSON.stringify(lesson), /NaN|undefined|Infinity/);
  }
  return z;
}
// At zero interest the displayed formulas must work without dividing by the rate.
for (const timing of ['start', 'end']) {
  const terms = { payment: 100, rate: 0, frequency: 12, years: 2, timing };
  const savings = { ...terms, principal: 500 };
  const fv = extraCalc('fv', savings);
  near(fv.answer, 2900);
  assert.equal(working('fv', savings, fv).formula, 'FV = P + PMT × n');
  for (const target of ['pv', 'fv']) {
    const data = { ...terms, target };
    const annuity = run('annuity', data);
    near(annuity.answer, 2400);
    assert.equal(working('annuity', data, annuity).formula, target.toUpperCase() + ' = PMT × n');
  }
}
near(run('irr', { cost: 100, flows: [110] }).answer, 10);
near(run('irr', { cost: 100, flows: [80] }).answer, -20);
near(run('irr', { cost: 100, flows: [0, 121] }).answer, 10);
near(run('irr', { cost: 100, flows: [0, 0, 100] }).answer, 0);
near(run('irr', { cost: 100, flows: [-10, 132] }).answer, 10);
assert.ok(run('irr', { cost: 100, flows: [230, -132] }).error);
assert.ok(run('irr', { cost: 100, flows: [0, -10] }).error);
near(run('payback', { cost: 100, flows: [40, 80] }).answer, 1.75);
near(run('payback', { cost: 100, flows: [0, 100] }).answer, 2);
near(run('payback', { cost: 100, flows: [55, 121], kind: 'discounted', rate: 10 }).answer, 1.5);
// R110 million discounted at 10% exactly covers R100 million at the end of year one.
const largeProject = { cost: 100_000_000, kind: 'discounted', rate: 10 };
const recovered = run('payback', { ...largeProject, flows: [110_000_000] });
assert.equal(recovered.unrecovered, false);
assert.equal(recovered.answer, 1);
assert.equal(recovered.sheet[1][3], 0);
assert.ok(run('payback', { ...largeProject, flows: [109_999_999.99] }).unrecovered);
// A small but real discount must not turn a shortfall into a recovery.
assert.ok(
  run('payback', { cost: 0.01, kind: 'discounted', rate: 0.000001, flows: [0.01] }).unrecovered,
);
assert.ok(run('payback', { cost: 100, flows: [-10, 50] }).unrecovered);
near(run('payback', { cost: 0, flows: [10] }).answer, 0);
near(run('perpetuity', { payment: 100, rate: 5, growth: 0 }).answer, 2000);
near(run('perpetuity', { payment: 100, rate: 8, growth: 3 }).answer, 2000);
assert.ok(run('perpetuity', { rate: 5, growth: 5 }).error);
near(run('breakeven', { fixed: 501, price: 6, variable: 1 }).answer, 101);
near(run('breakeven', { fixed: 1, price: 0.3, variable: 0.2 }).answer, 10);
assert.ok(run('breakeven', { price: 10, variable: 12 }).error);
for (const rate of [0, 0.01, 5, 10, 20]) {
  for (const frequency of [1, 2, 4, 12]) {
    const n = frequency * 5,
      i = rate / 100 / frequency;
    const spec = { rate, frequency, years: 5 };
    near(run('rates', { ...spec, target: 'nominal', rate: run('rates', spec).answer }).answer, rate);
    near(run('pv', { ...spec, amount: 1000 }).answer, 1000 / (1 + i) ** n);
    near(run('bond', { ...spec, coupon: rate }).answer, 10000);
    near(run('bond', { ...spec, coupon: 0 }).answer, 10000 / (1 + i) ** n);
    for (const timing of ['start', 'end']) {
      const offset = timing === 'start' ? 0 : 1;
      let pv = 0,
        fv = 0;
      for (let j = 0; j < n; j++) {
        pv += 100 / (1 + i) ** (j + offset);
        fv += 100 * (1 + i) ** (n - j - offset);
      }
      near(run('annuity', { ...spec, timing, payment: 100, target: 'pv' }).answer, pv);
      near(run('annuity', { ...spec, timing, payment: 100, target: 'fv' }).answer, fv);
    }
  }
}
for (const [key, d] of Object.entries({
  ...Object.fromEntries(Object.entries(extraModes).map(([k, v]) => [k, v.defaults])),
  investment: { values: [50000, 2500, 10, 180] },
  goal: { values: [5000, 100000, 10, 48] },
  loan: { values: [10000, 100, 10, 48] },
})) {
  const z = newModes[key]
    ? financialCalc(key, d)
    : extraModes[key]
      ? extraCalc(key, d)
      : calc(key, d.values);
  for (const places of [0, 2, 6]) {
    const w = working(key, d, z, places);
    assert.ok(w.steps.length >= 2);
    assert.doesNotMatch(JSON.stringify(w), /NaN|undefined|Infinity/);
    near(
      w.journal.reduce((a, r) => a + r[1] - r[2], 0),
      0,
    );
    assert.ok(Number.isFinite(question(key, places, 'ZAR').answer));
  }
}
console.log(runs + ' advanced scenarios passed. Lessons and practice checked for all 15 calculators.');
