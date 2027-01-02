const newModes = {
  pv: {
    name: 'Present value',
    title: 'Value over time',
    answer: 'Present value (PV)',
    defaults: { amount: 100000, rate: 9, frequency: 1, years: 5 },
  },
  irr: {
    name: 'Internal rate of return',
    title: 'Cumulative cash flow',
    answer: 'Internal rate of return (IRR)',
    defaults: { cost: 100000, flows: [30000, 35000, 40000, 45000] },
  },
  payback: {
    name: 'Payback period',
    title: 'Cumulative cash flow',
    answer: 'Payback period',
    defaults: { cost: 100000, flows: [30000, 35000, 40000, 45000], kind: 'simple', rate: 10 },
  },
  annuity: {
    name: 'Annuity',
    title: 'Payment values',
    answer: 'Annuity value',
    defaults: { payment: 1500, rate: 9, years: 5, frequency: 12, timing: 'end', target: 'pv' },
  },
  perpetuity: {
    name: 'Perpetuity',
    title: 'First 20 years',
    answer: 'Present value',
    defaults: { payment: 10000, rate: 10, growth: 2 },
  },
  rates: {
    name: 'Rate conversion',
    title: 'Growth of 1,000',
    answer: 'Effective annual rate',
    defaults: { rate: 12, frequency: 12, target: 'effective' },
  },
  bond: {
    name: 'Bond valuation',
    title: 'Discounted cash flows',
    answer: 'Bond price',
    defaults: { face: 10000, coupon: 8, rate: 10, years: 5, frequency: 2 },
  },
  breakeven: {
    name: 'Break-even',
    title: 'Revenue and costs',
    answer: 'Break-even volume',
    defaults: { fixed: 50000, price: 250, variable: 150, volume: 750 },
  },
};
Object.assign(extraModes, newModes);
function advancedFields(mode, d, field, choice) {
  const pct = { suffix: '%', max: 100 },
    pos = { min: 0.01 },
    freq = { 1: 'Annually', 2: 'Half-yearly', 4: 'Quarterly', 12: 'Monthly' };
  if (mode === 'pv') field('amount', 'Future value', pos);
  if (mode === 'annuity') {
    choice('target', 'Calculate', { pv: 'Present value', fv: 'Future value' });
    field('payment', 'Payment per period', pos);
    choice('timing', 'Payment timing', { end: 'End of period', start: 'Start of period' });
  }
  if (mode === 'bond') {
    field('face', 'Face value', pos);
    field('coupon', 'Coupon rate', pct);
  }
  if (['pv', 'annuity', 'bond'].includes(mode)) {
    field('rate', mode === 'bond' ? 'Annual yield' : 'Annual rate', pct);
    choice(
      'frequency',
      mode === 'bond' ? 'Coupons' : mode === 'annuity' ? 'Payments' : 'Compounding',
      freq,
      true,
    );
    field('years', mode === 'bond' ? 'To maturity' : 'Term', { suffix: 'years', min: 0.001, max: 100 });
  } else if (mode === 'perpetuity') {
    field('payment', 'First annual payment', pos);
    field('rate', 'Discount rate', pct);
    field('growth', 'Annual growth', { ...pct, min: -99 });
  } else if (mode === 'rates') {
    choice('target', 'Calculate', { effective: 'Effective rate', nominal: 'Nominal rate' });
    field('rate', d.target === 'effective' ? 'Nominal rate' : 'Effective rate', { ...pct, max: 200 });
    choice('frequency', 'Compounding', frequencies, true);
  } else if (mode === 'breakeven') {
    field('fixed', 'Fixed costs');
    field('price', 'Selling price per unit', pos);
    field('variable', 'Variable cost per unit');
    field('volume', 'Planned sales', { whole: true, suffix: 'units' });
  }
}
function solveIRR(cost, flows) {
  if (cost <= 0 || !flows.some((v) => v > 0))
    return { error: 'IRR needs a positive initial cost and at least one positive cash flow.' };
  // A single change of sign gives a unique positive discount factor.
  let positive = false;
  for (const f of flows) {
    if (f > 0) positive = true;
    if (f < 0 && positive)
      return {
        error:
          'These cash flows change sign more than once. IRR may be ambiguous. Use NPV at a chosen discount rate.',
      };
  }
  const npv = (r) => flows.reduce((s, v, i) => (v === 0 ? s : s + v / Math.pow(1 + r, i + 1)), -cost);
  let lo = -1,
    hi = 1;
  while (npv(hi) > 0 && hi < 1e13) hi *= 2;
  for (let j = 0; j < 135; j++) {
    const mid = lo + (hi - lo) / 2;
    if (mid === lo || mid === hi) break;
    if (npv(mid) > 0) lo = mid;
    else hi = mid;
  }
  let r = Math.abs(lo) < Math.abs(hi) ? lo : hi;
  if (Math.abs(r) < 1e-14) r = 0;
  if (!Number.isFinite(npv(r)) || Math.abs(npv(r)) > Math.max(cost, 1) * 1e-6)
    return { error: 'The rate is outside the reliable numerical range. Check the timing and amounts.' };
  return { r };
}
function projectCalc(key, d) {
  const irr = key === 'irr',
    discounted = !irr && d.kind === 'discounted';
  const solved = irr ? solveIRR(d.cost, d.flows) : { r: discounted ? d.rate / 100 : 0 };
  if (solved.error) return solved;
  const rate = solved.r * 100;
  const base = npvCalc({ ...d, rate });
  if (irr)
    return {
      ...base,
      answer: rate,
      percent: true,
      labels: ['Initial outlay', 'NPV at this rate'],
      metrics: [d.cost, Math.abs(base.answer) < 1e-6 ? 0 : base.answer],
      formula: '0 = −C₀ + Σ CFₜ ÷ (1 + IRR)ᵗ',
      explanation:
        'Find the annual rate that makes net present value zero. Vela narrows an interval by repeatedly halving it. This solver accepts a single change from negative to positive flows.',
      hint: 'Year-end cash flows. IRR is the rate at which the project’s NPV is zero.',
    };
  const k = base.sheet.findIndex((row) => row[3] >= 0);
  const term =
    k < 0 ? null : k === 0 ? 0 : k - 1 + Math.min(1, -base.sheet[k - 1][3] / base.sheet[k][2]);
  if (!discounted) {
    base.rows = base.rows.map(([t, net]) => [t, net + d.cost, d.cost]);
    base.sheet = base.sheet.map(([t, cf, , net]) => [t, cf, net]);
    base.heads = ['Year', 'Cash flow', 'Cumulative net'];
    base.legend = ['Inflows less later costs', 'Initial outlay'];
  }
  return {
    ...base,
    answer: term ?? 0,
    unrecovered: term === null,
    answerUnit: 'years',
    answerLabel: discounted ? 'Discounted payback' : 'Payback period',
    labels: ['Initial outlay', 'Final net balance'],
    metrics: [d.cost, base.answer],
    cross: k,
    formula: 'Full years + unrecovered amount ÷ next year’s flow',
    explanation:
      'Find the first time cumulative net cash flow reaches zero. The fraction of a year assumes the recovery year’s cash flow arrives evenly.' +
      (discounted ? ' Discount each flow before calculating recovery.' : ''),
    hint:
      term === null
        ? 'The initial outlay is not recovered within the years entered.'
        : 'First recovery, assuming cash flows occur evenly within the recovery year.',
  };
}
function financialCalc(key, d) {
  if (key === 'irr' || key === 'payback') return projectCalc(key, d);
  const rows = [],
    sheet = [];
  const annual = d.rate / 100,
    m = d.frequency,
    i = annual / m;
  if (key === 'breakeven') {
    const unit = (Math.round(d.price * 100) - Math.round(d.variable * 100)) / 100;
    if (unit <= 0)
      return { error: 'Selling price must exceed variable cost per unit to cover fixed costs.' };
    const exact = d.fixed / unit,
      answer = Math.ceil(Math.round(d.fixed * 100) / Math.round(unit * 100));
    const range = Math.max(Math.ceil(answer * 1.5), d.volume, 1);
    const axis = new Set([answer, d.volume]);
    for (let j = 0; j <= 20; j++) axis.add(Math.round((range * j) / 20));
    for (const q of [...axis].sort((a, b) => a - b)) {
      rows.push([q, q * d.price, d.fixed + q * d.variable]);
      sheet.push([q, q * d.price, d.fixed + q * d.variable, q * unit - d.fixed]);
    }
    return {
      rows,
      sheet,
      answer,
      answerUnit: 'units',
      numericAxis: true,
      exact,
      unit: 'Units',
      short: '',
      metrics: [unit, d.volume * unit - d.fixed],
      labels: ['Contribution per unit', 'Planned profit'],
      heads: ['Units', 'Revenue', 'Total cost', 'Profit'],
      legend: ['Revenue', 'Total cost'],
      hint: 'Whole units are rounded up. Planned profit uses the sales volume you entered.',
      formula: 'Fixed costs ÷ (selling price − variable cost per unit)',
      explanation:
        'The contribution per unit covers fixed costs first. This assumes a single product, stable unit costs and a constant selling price. The result rounds up to the first whole unit that covers all costs.',
    };
  }
  if (key === 'perpetuity') {
    const g = d.growth / 100;
    if (g >= annual)
      return { error: 'The discount rate must exceed the growth rate for a finite present value.' };
    const answer = d.payment / (annual - g);
    let pv = 0;
    rows.push([0, 0, answer]);
    for (let t = 1; t <= 20; t++) {
      const cash = d.payment * (1 + g) ** (t - 1),
        value = cash / (1 + annual) ** t;
      pv += value;
      rows.push([t, pv, answer]);
      sheet.push([t, cash, value, pv]);
    }
    return {
      ...annualLabels,
      rows,
      sheet,
      answer,
      metrics: [d.payment, pv],
      labels: ['First payment', 'PV of first 20 years'],
      heads: ['Year', 'Payment', 'Present value', 'Cumulative PV'],
      legend: ['Cumulative PV', 'Perpetuity PV'],
      formula: 'PV = C₁ ÷ (r − g)',
      explanation:
        'The first payment arrives one year from today. Payments grow by g each year forever and are discounted at r. Set growth to zero for a level perpetuity.',
      hint: 'The valuation covers all future payments. The schedule shows the first 20 years.',
    };
  }
  if (key === 'rates') {
    const effective = d.target === 'effective',
      periodic = effective ? i : Math.expm1(Math.log1p(annual) / m);
    const answer = 100 * (effective ? Math.expm1(m * Math.log1p(periodic)) : periodic * m);
    for (let t = 0; t <= m; t++) {
      const compounded = 1000 * (1 + periodic) ** t,
        simple = 1000 * (1 + periodic * t);
      rows.push([t, compounded, simple]);
      sheet.push([t, compounded, simple, compounded - simple]);
    }
    return {
      rows,
      sheet,
      unit: 'Period',
      short: 'P',
      percent: true,
      answer,
      answerLabel: effective ? 'Effective annual rate' : 'Nominal annual rate',
      metrics: [periodic * 100, rows[m][1]],
      metricUnits: ['%', 'money'],
      labels: ['Rate per period', 'Final value of 1,000'],
      heads: ['Period', 'Compounded', 'Simple', 'Difference'],
      legend: ['Compounded', 'Simple interest'],
      formula: effective ? 'EAR = (1 + j ÷ m)^m − 1' : 'j = m × [(1 + EAR)^(1 ÷ m) − 1]',
      explanation:
        'The nominal rate j is split across m periods. The effective annual rate accounts for interest earned on previous interest.',
      hint: 'Both series start with 1,000 and use the same nominal annual rate.',
    };
  }
  const n = Math.round(m * d.years);
  if (n < 1 || Math.abs(m * d.years - n) > 1e-7)
    return { error: 'Choose a term with a whole number of periods.' };
  const step = { unit: 'Period', short: 'P' };
  const df = (t) => Math.exp(-t * Math.log1p(i)),
    factor = (t) => (i ? -Math.expm1(-t * Math.log1p(i)) / i : t);
  if (key === 'pv') {
    const answer = d.amount * df(n);
    for (let t = 0; t <= n; t++) {
      const value = d.amount * df(n - t);
      rows.push([t, value, answer]);
      sheet.push([t, value, value - answer]);
    }
    return {
      ...step,
      rows,
      sheet,
      answer,
      metrics: [d.amount, d.amount - answer],
      labels: ['Future value', 'Total discount'],
      heads: ['Period', 'Value', 'Growth to date'],
      legend: ['Value', 'Present value'],
      formula: 'PV = FV ÷ (1 + i)^n',
      explanation:
        'Discount the single future payment for n periods at periodic rate i. Divide the nominal annual rate by the number of compounding periods per year.',
      hint: 'The chart shows today’s value growing to the future amount.',
    };
  }
  if (key === 'bond') {
    const coupon = (d.face * d.coupon) / 100 / m,
      principal = d.face * df(n),
      coupons = coupon * factor(n);
    let cumulative = 0,
      total = 0;
    rows.push([0, 0, 0]);
    for (let t = 1; t <= n; t++) {
      const paid = coupon + (t === n ? d.face : 0),
        pv = paid * df(t);
      cumulative += pv;
      total += paid;
      rows.push([t, cumulative, total]);
      sheet.push([t, coupon, t === n ? d.face : 0, pv, cumulative]);
    }
    return {
      ...step,
      rows,
      sheet,
      answer: principal + coupons,
      metrics: [coupons, principal],
      labels: ['PV of coupons', 'PV of face value'],
      heads: ['Period', 'Coupon', 'Redemption', 'PV of payment', 'Cumulative PV'],
      legend: ['Discounted total', 'Cash received'],
      formula: 'Price = PV of coupons + PV of face value',
      explanation:
        'Each fixed coupon is face value × annual coupon rate ÷ frequency. Discount all coupons and the final principal at the periodic yield. Zero-coupon bonds are supported.',
      hint: 'Valued on a coupon date. The bond pays face value at maturity.',
    };
  }
  const due = d.timing === 'start',
    pv = d.target === 'pv',
    mult = due ? 1 + i : 1;
  let running = 0;
  rows.push([0, 0, 0]);
  for (let t = 1; t <= n; t++) {
    const fv = d.payment * (i ? Math.expm1(t * Math.log1p(i)) / i : t) * mult;
    const value = d.payment * df(t - (due ? 1 : 0));
    running += value;
    rows.push([t, pv ? running : fv, d.payment * t]);
    sheet.push([t, d.payment, value, running, fv]);
  }
  const answer = rows[n][1],
    total = n * d.payment;
  return {
    ...step,
    rows,
    sheet,
    answer,
    answerLabel: pv ? 'Present value of annuity' : 'Future value of annuity',
    metrics: [total, Math.abs(answer - total)],
    labels: ['Total payments', pv ? 'Total discount' : 'Interest earned'],
    heads: ['Payment', 'Amount', 'PV of payment', 'Cumulative PV', 'FV at period end'],
    legend: [pv ? 'Cumulative PV' : 'Future value', 'Payments'],
    formula:
      i === 0
        ? (pv ? 'PV' : 'FV') + ' = PMT × n'
        : (pv ? 'PV = PMT × [1 − (1 + i)^(−n)] ÷ i' : 'FV = PMT × [(1 + i)^n − 1] ÷ i') +
          (due ? ' × (1 + i)' : ''),
    explanation:
      'Payments are constant. The annual rate is divided by the number of payments per year. Beginning-of-period payments receive one extra period of growth. At zero interest, multiply each payment by the number of payments.',
    hint: due
      ? 'Annuity due. The first payment is made today.'
      : 'Ordinary annuity. Payments arrive at the end of each period.',
  };
}
if (typeof module !== 'undefined') module.exports = { financialCalc, newModes, solveIRR };
