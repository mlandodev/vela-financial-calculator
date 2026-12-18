const compactScreen = matchMedia('(max-width:1120px)');
let collapsed = false,
  drawer = false,
  seed = Math.floor(Math.random() * 5000),
  lessonView = 'steps';
function showRail(open) {
  drawer = compactScreen.matches && open;
  document.body.classList.toggle('collapsed', collapsed && !compactScreen.matches);
  document.body.classList.toggle('drawer', drawer);
  $('#menu').setAttribute('aria-expanded', compactScreen.matches ? drawer : !collapsed);
  $('#shade').hidden = !drawer;
  $('#rail').inert = compactScreen.matches && !drawer;
  $('#page').inert = drawer;
  $('header').inert = drawer;
  if (drawer) $('#hideRail').focus();
}
$('#menu').onclick = () => {
  if (!compactScreen.matches) collapsed = !collapsed;
  showRail(true);
};
$('#hideRail').onclick = $('#shade').onclick = () => {
  showRail(false);
  $('#menu').focus();
};
compactScreen.onchange = () => showRail(false);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawer) $('#hideRail').click();
});
all('nav button[data-mode]').forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.mode;
      showRail(false);
      seed++;
      lessonView = 'steps';
      render();
      b.scrollIntoView({ block: 'nearest' });
      window.scrollTo(0, 0);
      if (compactScreen.matches) $('#menu').focus({ preventScroll: true });
    }),
);
function answerText(z, code) {
  const d = studying ? precision : z.percent ? 4 : 2;
  if (z.unrecovered) return 'Not recovered';
  if (z.percent) return number(z.answer, d) + '%';
  if (z.answerUnit) return number(z.answer, z.answerUnit === 'units' ? 0 : d) + ' ' + z.answerUnit;
  return code ? code + ' ' + number(z.answer, d) : money(z.answer, d);
}
function metricText(z, k) {
  return z.metricUnits?.[k] === '%'
    ? number(z.metrics[k], studying ? precision : 4) + '%'
    : money(z.metrics[k]);
}
function append(parent, tag, txt, cls = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = txt;
  parent.append(el);
  return el;
}
function renderSteps(root) {
  const w = working(mode, state[mode], result, precision);
  append(root, 'p', w.formula, 'equation');
  const list = append(root, 'ol', '', 'workList');
  w.steps.forEach(([name, math]) => {
    const item = append(list, 'li', '');
    append(item, 'b', name);
    append(item, 'div', math);
  });
  if (w.journal.length) {
    append(root, 'h3', 'Journal entry');
    append(root, 'p', w.journalNote, 'caption');
    const grid = append(root, 'table', '', 'journal');
    const head = grid.createTHead().insertRow();
    for (const label of ['Account', 'Debit', 'Credit']) append(head, 'th', label);
    const rows = grid.createTBody();
    const entries = journalRows(w.journal, precision);
    for (const cells of entries) {
      const tr = rows.insertRow();
      cells.forEach((v) => append(tr, 'td', v));
    }
  }
  append(root, 'p', 'Shown in ' + currency + '. Only displayed values are rounded.', 'caption');
}
function journalRows(journal, d) {
  const lines = journal.map(([label, a, b]) => [label, a ? number(a, d) : '—', b ? number(b, d) : '—']);
  if (journal.length === 3) {
    const rounded =
      Number(number(journal[2][2], d).replaceAll(',', '')) -
      Number(number(journal[1][1], d).replaceAll(',', ''));
    lines[0][1] = number(rounded, d);
  }
  return lines;
}
function renderPractice(root) {
  const q = question(mode, seed, currency),
    places = q.unit === 'units' ? 0 : precision;
  append(root, 'p', q.text, 'quizText');
  append(
    root,
    'p',
    'Enter your answer in ' +
      q.unit +
      ' to ' +
      places +
      ' decimal place' +
      (places === 1 ? '' : 's') +
      '.',
    'caption',
  );
  const form = append(root, 'form', '', 'quizForm');
  const input = append(form, 'input', '');
  input.setAttribute('aria-label', 'Practice answer');
  input.inputMode = q.answer < 0 ? 'text' : 'decimal';
  input.placeholder = 'Your answer';
  const check = append(form, 'button', 'Check answer', 'primary');
  const feedback = append(root, 'div', '', 'feedback');
  feedback.setAttribute('role', 'status');
  const actions = append(root, 'div', '', 'between');
  const reveal = append(actions, 'button', 'Show solution', 'quiet');
  const next = append(actions, 'button', 'New question', 'quiet');
  function solution(correct) {
    feedback.replaceChildren();
    append(feedback, 'b', correct ? 'Correct!' : 'Solution');
    append(feedback, 'p', q.solution + ' ≈ ' + number(q.answer, places) + ' ' + q.unit);
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = input.value
      .trim()
      .replace(/\s/g, '')
      .replace(/,(?=\d{3}(?:,|\.|$))/g, '')
      .replace(',', '.');
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value))
      feedback.textContent = 'Enter a number to check your answer.';
    else if (
      Math.abs(Number(value) - q.answer) <= 0.500000001 * 10 ** -places &&
      (q.unit !== 'units' || Number.isInteger(+value))
    )
      solution(true);
    else feedback.textContent = 'Try again. Check the units and the timing of each payment.';
  };
  reveal.onclick = () => solution(false);
  next.onclick = () => {
    seed++;
    refreshStudy();
    $('#study input').focus({ preventScroll: true });
  };
}
const chartTab = append($('.studyTabs'), 'button', '', 'chartTab');
chartTab.innerHTML = icon('ChartSpline');
chartTab.setAttribute('aria-label', 'View chart and table');
chartTab.title = 'Chart and table';
function refreshStudy() {
  $('#study').hidden = !studying;
  $('#student').setAttribute('aria-pressed', studying);
  $('.plot').hidden = studying && lessonView !== 'chart' && !!result;
  $('#studyBody').hidden = lessonView === 'chart' || !result;
  for (const [el, key] of [
    [$('#steps'), 'steps'],
    [$('#practice'), 'practice'],
    [chartTab, 'chart'],
  ])
    el.setAttribute('aria-pressed', lessonView === key);
  const root = $('#studyBody');
  root.replaceChildren();
  if (!studying || root.hidden) return;
  if (lessonView === 'practice') renderPractice(root);
  else renderSteps(root);
}
$('#steps').onclick = () => {
  lessonView = 'steps';
  update();
};
$('#practice').onclick = () => {
  lessonView = 'practice';
  update();
};
chartTab.onclick = () => {
  lessonView = 'chart';
  update();
};
$('#student').onclick = () => {
  studying = !studying;
  lessonView = 'steps';
  update();
};
$('#precision').onchange = (e) => {
  precision = +e.target.value;
  update();
};
showRail(false);
render();
