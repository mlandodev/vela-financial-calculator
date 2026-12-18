// The same working is used for the study panel and the PDF report.
function working(key, d, z, places = 2) {
  const fmt = (x, n = places) =>
    Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
  const f = (x) => fmt(x),
    dec = (x) => Number(x.toPrecision(9)).toString();
  const steps = [],
    journal = [];
  const add = (label, expression) => steps.push([label, expression]);
  const post = (account, dr, cr) => journal.push([account, dr, cr]);
  const earned = (value) => {
    if (value > 0) {
      post('Bank', value, 0);
      post('Interest income', 0, value);
    }
  };
  let journalNote = '',
    formula = z.formula || '',
    note = z.explanation || '';
  const a = z.answer;
  if (['investment', 'loan', 'goal'].includes(key)) {
    const [p, b, r, n] = d.values,
      i = r / 1200,
      F = i ? Math.expm1(n * Math.log1p(i)) / i : n;
    add(
      'Find the monthly rate',
      'i = ' + r + '% ÷ 12 = ' + dec(i) + ' per month. Use ' + n + ' months.',
    );
    if (key === 'loan') {
      const pay = i ? (p * i) / (1 - (1 + i) ** -n) : p / n;
      formula = i ? 'PMT = P × i ÷ [1 − (1 + i)^(−n)]' : 'PMT = P ÷ n';
      add(
        'Find the contractual payment',
        (i ? f(p) + ' × ' + dec(i) + ' ÷ [1 − (1 + ' + dec(i) + ')^(−' + n + ')]' : f(p) + ' ÷ ' + n) +
          ' = ' +
          f(pay),
      );
      add(
        'Include extra repayments',
        f(pay) +
          ' + ' +
          f(b) +
          ' gives ' +
          f(a) +
          ' per month, capped at the amount owed. Payoff takes ' +
          z.term +
          ' months.',
      );
      add('Find the interest paid', f(z.metrics[0]) + ' − ' + f(p) + ' = ' + f(z.metrics[1]));
      const interest = z.rows[1][3],
        cash = z.rows[1][4];
      journalNote = 'Borrower’s first payment, assuming no fees.';
      post('Loan payable', cash - interest, 0);
      if (interest > 0) post('Interest expense', interest, 0);
      post('Bank', 0, cash);
    } else {
      const start = p * (1 + i) ** n;
      formula =
        key === 'goal'
          ? 'PMT = max(0, (Goal − future value of principal) ÷ factor)'
          : 'FV = P × (1 + i)^n + PMT × factor';
      add('Grow the initial amount', f(p) + ' × (1 + ' + dec(i) + ')^' + n + ' = ' + f(start));
      add(
        'Find the deposit factor',
        i
          ? '[(1 + ' + dec(i) + ')^' + n + ' − 1] ÷ ' + dec(i) + ' = ' + dec(F)
          : 'At 0%, use the number of months, ' + n + '.',
      );
      if (key === 'goal')
        add(
          'Find each month-end deposit',
          start >= b
            ? 'The opening savings already grow to the target. No deposits are needed.'
            : '(' + f(b) + ' − ' + f(start) + ') ÷ ' + dec(F) + ' = ' + f(a),
        );
      else add('Add future contributions', f(start) + ' + ' + f(b) + ' × ' + dec(F) + ' = ' + f(a));
    }
    note =
      'Fixed annual rate with monthly compounding and month-end payments. Fees, taxes and inflation are excluded.';
  } else if (['irr', 'npv', 'payback'].includes(key)) {
    const rate = key === 'irr' ? a : key === 'payback' && d.kind === 'simple' ? 0 : d.rate;
    add('Record today’s investment', 'Year 0 = −' + f(d.cost) + '. No discount applies today.');
    if (key === 'irr') {
      const npv = (p) => d.flows.reduce((s, v, j) => s + v / (1 + p / 100) ** (j + 1), -d.cost);
      const lower = Math.max(-99.999999, a - Math.min(1, (100 + a) / 2));
      add(
        'Bracket the zero',
        'At ' +
          fmt(lower, 5) +
          '%, NPV ≈ ' +
          f(npv(lower)) +
          '. At ' +
          fmt(a + 1, 5) +
          '%, NPV ≈ ' +
          f(npv(a + 1)) +
          '.',
      );
      add(
        'Narrow the interval',
        'Halve the interval, keeping the side where NPV changes sign. Repeat until NPV ≈ 0.',
      );
      add(
        'Check the solution',
        'IRR ≈ ' +
          fmt(a, Math.max(4, places)) +
          '%. Discounted future flows total ' +
          f(d.cost + z.metrics[1]) +
          '.',
      );
    } else {
      const vals = d.flows.map((v, k) => v / (1 + rate / 100) ** (k + 1));
      add(
        rate ? 'Discount each cash flow' : 'Use undiscounted cash flows',
        vals
          .slice(0, 3)
          .map(
            (v, k) =>
              'Year ' +
              (k + 1) +
              ' = ' +
              f(d.flows[k]) +
              (rate ? ' ÷ (1 + ' + dec(rate / 100) + ')^' + (k + 1) + ' = ' + f(v) : ''),
          )
          .join('  •  ') + (vals.length > 3 ? ' … See the full schedule.' : ''),
      );
      if (key === 'npv') {
        add(
          'Sum the present values',
          vals.length <= 6
            ? vals.map(f).join(' + ') + ' ≈ ' + f(z.metrics[1])
            : 'All ' + vals.length + ' discounted flows total ' + f(z.metrics[1]) + '.',
        );
        add('Deduct the initial cost', f(z.metrics[1]) + ' − ' + f(d.cost) + ' = ' + f(a));
      } else {
        const k = z.cross;
        if (k > 0) {
          const rest = d.cost - vals.slice(0, k - 1).reduce((s, v) => s + v, 0);
          add(
            'Find the recovery year',
            'At the start of year ' + k + ', ' + f(rest) + ' is still outstanding.',
          );
          add(
            'Interpolate the last year',
            k - 1 + ' + ' + f(rest) + ' ÷ ' + f(vals[k - 1]) + ' ≈ ' + f(a) + ' years',
          );
        } else
          add(
            'Check recovery',
            k < 0
              ? 'Cumulative cash flow never reaches zero in the period entered.'
              : 'There is no initial outlay to recover.',
          );
      }
    }
  } else if (key === 'dep') {
    const j = d.year,
      row = z.sheet[j - 1],
      base = d.cost - d.residual,
      life = d.life,
      left = life - j + 1;
    const rate =
      d.method === 'diminishing'
        ? d.autoRate
          ? 1 - (d.residual / d.cost) ** (1 / life)
          : d.rate / 100
        : d.method === 'accelerated'
          ? 1.5 / life
          : 2 / life;
    add('Calculate the depreciable amount', f(d.cost) + ' − ' + f(d.residual) + ' = ' + f(base));
    let exp;
    if (d.method === 'straight') exp = f(base) + ' ÷ ' + life;
    else if (d.method === 'sum') exp = f(base) + ' × ' + left + ' ÷ ' + (life * (life + 1)) / 2;
    else if (['hours', 'units'].includes(d.method))
      exp = f(base) + ' × ' + d.usage[j - 1] + ' ÷ ' + d.capacity;
    else {
      if (d.method === 'diminishing' && d.autoRate)
        add(
          'Derive the rate',
          '1 − (' + f(d.residual) + ' ÷ ' + f(d.cost) + ')^(1 ÷ ' + life + ') = ' + dec(rate),
        );
      exp = f(row[1]) + ' × ' + dec(rate);
      if (d.method === 'switch')
        exp = 'max(' + exp + ', ' + f(row[1] - d.residual) + ' ÷ ' + left + ')';
      exp = 'min(' + exp + ', ' + f(row[1] - d.residual) + ')';
    }
    add('Charge for year ' + j, exp + ' = ' + f(a));
    add('Close the year', f(row[1]) + ' − ' + f(a) + ' = ' + f(row[4]) + ' book value');
    add('Accumulate depreciation', f(d.cost) + ' − ' + f(row[4]) + ' = ' + f(row[3]));
    if (a > 0) {
      journalNote = 'Year ' + j + ' for an asset used in administration.';
      post('Depreciation expense', a, 0);
      post('Accumulated depreciation', 0, a);
    }
  } else if (key === 'interest' || key === 'fv') {
    const simple = d.kind === 'simple',
      m = simple ? 1 : d.frequency,
      n = simple ? d.years : Math.round(m * d.years),
      i = d.rate / 100 / m;
    if (z.percent) {
      add(
        'Find the growth multiple',
        f(d.final) + ' ÷ ' + f(d.principal) + ' = ' + dec(d.final / d.principal),
      );
      add(
        'Solve for the annual rate',
        (simple
          ? '(' + dec(d.final / d.principal) + ' − 1) ÷ ' + n
          : m + ' × [(' + dec(d.final / d.principal) + ')^(1 ÷ ' + n + ') − 1]') +
          ' ≈ ' +
          fmt(a, Math.max(4, places)) +
          '%',
      );
    } else if (simple) {
      add('Convert the rate', d.rate + '% = ' + dec(i));
      add('Calculate simple interest', f(d.principal) + ' × ' + dec(i) + ' × ' + n + ' = ' + f(a));
      add('Add the principal', f(d.principal) + ' + ' + f(a) + ' = ' + f(z.metrics[1]));
    } else {
      const factor = (1 + i) ** n,
        principal = d.principal * factor;
      add(
        'Set the periodic rate',
        d.rate + '% ÷ ' + m + ' = ' + dec(i) + ' for each of ' + n + ' periods.',
      );
      add(
        'Compound the opening balance',
        f(d.principal) + ' × (1 + ' + dec(i) + ')^' + n + ' = ' + f(principal),
      );
      if (key === 'fv') {
        if (d.payment)
          add(
            'Grow the deposits',
            f(d.payment) +
              ' × ' +
              dec(i ? (factor - 1) / i : n) +
              (d.timing === 'start' ? ' × ' + dec(1 + i) : '') +
              ' ≈ ' +
              f(a - principal),
          );
        add('Find future value', f(principal) + ' + ' + f(a - principal) + ' = ' + f(a));
      } else add('Subtract the principal', f(principal) + ' − ' + f(d.principal) + ' = ' + f(a));
    }
    journalNote = 'If interest is credited to a bank account and has not been recorded yet.';
    earned(key === 'fv' ? z.metrics[1] : z.percent ? z.metrics[0] : a);
  } else if (key === 'breakeven') {
    add('Find unit contribution', f(d.price) + ' − ' + f(d.variable) + ' = ' + f(z.metrics[0]));
    add(
      'Cover fixed costs',
      f(d.fixed) + ' ÷ ' + f(z.metrics[0]) + ' ≈ ' + f(z.exact) + '. Round up to ' + a + ' units.',
    );
    add(
      'Check planned profit',
      d.volume + ' × ' + f(z.metrics[0]) + ' − ' + f(d.fixed) + ' = ' + f(z.metrics[1]),
    );
  } else if (key === 'rates') {
    const m = d.frequency,
      r = d.rate / 100;
    add(
      'Find the periodic rate',
      (d.target === 'effective' ? dec(r) + ' ÷ ' + m : '(1 + ' + dec(r) + ')^(1 ÷ ' + m + ') − 1') +
        ' ≈ ' +
        dec(z.metrics[0] / 100),
    );
    add(
      'Annualise the rate',
      (d.target === 'effective'
        ? '(1 + ' + dec(z.metrics[0] / 100) + ')^' + m + ' − 1'
        : dec(z.metrics[0] / 100) + ' × ' + m) +
        ' ≈ ' +
        fmt(a, Math.max(4, places)) +
        '%',
    );
  } else if (key === 'perpetuity') {
    add(
      'Calculate the rate spread',
      d.rate + '% − ' + d.growth + '% = ' + dec((d.rate - d.growth) / 100),
    );
    add(
      'Capitalise next year’s payment',
      f(d.payment) + ' ÷ ' + dec((d.rate - d.growth) / 100) + ' = ' + f(a),
    );
  } else {
    const m = d.frequency,
      n = Math.round(d.years * m),
      i = d.rate / 100 / m,
      factor = i ? (1 - (1 + i) ** -n) / i : n;
    add(
      'Match rate and timing',
      d.rate +
        '% ÷ ' +
        m +
        ' = ' +
        dec(i) +
        ' per period. Use ' +
        d.years +
        ' × ' +
        m +
        ' = ' +
        n +
        ' periods.',
    );
    if (key === 'pv')
      add('Discount the future amount', f(d.amount) + ' ÷ (1 + ' + dec(i) + ')^' + n + ' = ' + f(a));
    else if (key === 'annuity') {
      const v = d.target === 'pv' ? factor : i ? ((1 + i) ** n - 1) / i : n;
      add(
        'Calculate the annuity factor',
        !i
          ? 'At 0%, use ' + n + '.'
          : (d.target === 'pv'
              ? '[1 − (1 + ' + dec(i) + ')^(−' + n + ')]'
              : '[(1 + ' + dec(i) + ')^' + n + ' − 1]') +
              ' ÷ ' +
              dec(i) +
              ' ≈ ' +
              dec(v),
      );
      add(
        'Value the payment stream',
        f(d.payment) + ' × ' + dec(v) + (d.timing === 'start' ? ' × ' + dec(1 + i) : '') + ' ≈ ' + f(a),
      );
    } else {
      const c = (d.face * d.coupon) / 100 / m;
      add('Calculate each coupon', f(d.face) + ' × ' + d.coupon + '% ÷ ' + m + ' = ' + f(c));
      add('Discount the coupons', f(c) + ' × ' + dec(factor) + ' ≈ ' + f(z.metrics[0]));
      add(
        'Discount the face value',
        f(d.face) + ' ÷ (1 + ' + dec(i) + ')^' + n + ' = ' + f(z.metrics[1]),
      );
      add('Add the two values', f(z.metrics[0]) + ' + ' + f(z.metrics[1]) + ' = ' + f(a));
      if (a > 0) {
        journalNote = 'Illustrative purchase at the calculated price, with no transaction fees.';
        post('Bond investment', a, 0);
        post('Bank', 0, a);
      }
    }
  }
  return { steps, formula, note, journal, journalNote };
}
function question(key, seed, cur) {
  const p = (5 + (seed % 11)) * 1000,
    t = 2 + (seed % 4),
    r = 5 + (seed % 6),
    i = r / 100,
    g = 1 + i;
  const c = cur + ' ' + p;
  const q = (text, answer, unit, solution) => ({ text, answer, unit, solution });
  switch (key) {
    case 'dep':
      return q(
        'Equipment costs ' +
          c +
          ' with a residual value of ' +
          cur +
          ' 1,000. What is the annual straight-line charge over ' +
          t +
          ' years?',
        (p - 1000) / t,
        cur,
        '(' + p + ' − 1,000) ÷ ' + t,
      );
    case 'pv':
      return q(
        'What is ' + c + ' due in ' + t + ' years worth today at ' + r + '% compounded annually?',
        p / g ** t,
        cur,
        p + ' ÷ ' + g + '^' + t,
      );
    case 'irr':
      return q(
        'Invest ' +
          c +
          ' today and receive ' +
          cur +
          ' ' +
          Math.round(p * g) +
          ' a year later. What is the IRR?',
        r,
        '%',
        '(' + Math.round(p * g) + ' ÷ ' + p + ' − 1) × 100',
      );
    case 'npv':
      return q(
        'A project costs ' +
          c +
          ' and pays ' +
          cur +
          ' ' +
          p * 1.5 +
          ' in year ' +
          t +
          ' only. What is the NPV at ' +
          r +
          '%?',
        (p * 1.5) / g ** t - p,
        cur,
        p * 1.5 + ' ÷ ' + g + '^' + t + ' − ' + p,
      );
    case 'payback':
      return q(
        'A project costs ' +
          c +
          ' and returns ' +
          cur +
          ' 4,000 evenly each year. Find simple payback.',
        p / 4000,
        'years',
        p + ' ÷ 4,000',
      );
    case 'breakeven':
      return q(
        'Fixed costs are ' +
          c +
          '. A unit sells for 125 and costs 50 to make. How many whole units cover all costs?',
        Math.ceil(p / 75),
        'units',
        'Round up ' + p + ' ÷ (125 − 50)',
      );
    case 'annuity':
      return q(
        'What is the present value of ' +
          c +
          ' paid at each year-end for ' +
          t +
          ' years at ' +
          r +
          '%?',
        (p * (1 - g ** -t)) / i,
        cur,
        p + ' × [1 − ' + g + '^(−' + t + ')] ÷ ' + i,
      );
    case 'perpetuity':
      return q(
        'An annual payment of ' +
          c +
          ' starts one year from now and continues forever. Value it at ' +
          r +
          '%.',
        p / i,
        cur,
        p + ' ÷ ' + i,
      );
    case 'bond':
      return q(
        'A two-year bond has face value ' +
          c +
          ' and annual coupons of 6%. What is its price at a yield of ' +
          r +
          '%?',
        (p * 0.06) / g + (p * 1.06) / g ** 2,
        cur,
        p * 0.06 + ' ÷ ' + g + ' + ' + p * 1.06 + ' ÷ ' + g + '²',
      );
    case 'rates':
      return q(
        'Find the effective annual percentage rate for ' + r + '% nominal interest compounded monthly.',
        ((1 + i / 12) ** 12 - 1) * 100,
        '%',
        '[(1 + ' + i + ' ÷ 12)^12 − 1] × 100',
      );
    case 'goal':
      return q(
        'Save ' +
          c +
          ' over ' +
          t +
          ' years with no interest or opening savings. How much must you deposit per month?',
        p / (12 * t),
        cur,
        p + ' ÷ ' + 12 * t,
      );
    case 'loan':
      return q(
        'Borrow ' +
          c +
          ' at ' +
          r +
          '% nominal interest. How much of the first month’s payment is interest?',
        (p * i) / 12,
        cur,
        p + ' × ' + i + ' ÷ 12',
      );
    case 'interest':
      return q(
        'Calculate simple interest on ' + c + ' at ' + r + '% per year for ' + t + ' years.',
        p * i * t,
        cur,
        p + ' × ' + i + ' × ' + t,
      );
    default:
      return q(
        'Invest ' +
          c +
          ' at ' +
          r +
          '% compounded annually for ' +
          t +
          ' years. What is the final value?',
        p * g ** t,
        cur,
        p + ' × ' + g + '^' + t,
      );
  }
}
if (typeof module !== 'undefined') module.exports = { working, question };
