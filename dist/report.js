function makeReport(jsPDF, fonts, model) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true });
  const { title, currency, date, answer, label, metrics, inputs, lesson, headers, rows, highlight } =
    model;
  for (const [i, weight] of ['normal', 'bold'].entries()) {
    doc.addFileToVFS(weight + '.ttf', fonts[i]);
    doc.addFont(weight + '.ttf', 'Vela', weight);
  }
  const ink = '#0A0F10',
    quiet = '#505852',
    lime = '#C8E633',
    olive = '#485A00',
    paper = '#F3F1EA';
  const W = doc.internal.pageSize.getWidth(),
    H = doc.internal.pageSize.getHeight(),
    L = 40,
    R = W - 40;
  let y = 88;
  doc.setProperties({ title: 'Vela — ' + title, author: 'Vela' });
  function text(value, x, top, size = 11, color = ink, bold = false, align = 'left', maxWidth) {
    doc.setTextColor(color);
    doc.setFont('Vela', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(String(value), x, top, { align, maxWidth });
  }
  function page() {
    doc.addPage();
    y = 88;
  }
  function room(h) {
    if (y + h > H - 59) page();
  }
  function heading(name) {
    room(72);
    text(name, L, y + 15, 14, ink, true);
    y += 28;
  }
  function paragraph(value, color = quiet, bold = false, size = 10.5) {
    doc.setFont('Vela', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(String(value), R - L - 2);
    room(15 * lines.length + 6);
    for (const line of lines) {
      text(line, L, y + 11, size, color, bold);
      y += 15;
    }
    y += 4;
  }
  function table(head, body, numeric = true, selected = null) {
    if (!body.length) return;
    doc.autoTable({
      startY: y,
      head: head ? [head] : undefined,
      body,
      theme: 'plain',
      margin: { left: L, right: L, top: 88, bottom: 57 },
      rowPageBreak: 'avoid',
      styles: {
        font: 'Vela',
        fontSize: head && head.length > 4 ? 8.3 : 9.5,
        textColor: ink,
        cellPadding: 6,
        halign: numeric ? 'right' : 'left',
        overflow: 'linebreak',
      },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: numeric ? 'auto' : 140 } },
      headStyles: { font: 'Vela', fontStyle: 'bold', fillColor: ink, textColor: '#F4F1E9' },
      alternateRowStyles: { fillColor: paper },
      didParseCell: (cell) => {
        if (cell.column.index === 0) cell.cell.styles.halign = 'left';
        if (cell.section === 'body' && cell.row.raw[0] === selected)
          cell.cell.styles.fillColor = '#E8F5A3';
      },
    });
    y = doc.lastAutoTable.finalY + 15;
  }
  text(title, L, y + 16, 21, ink, true);
  y += 34;
  doc.setFillColor(ink);
  doc.roundedRect(L, y, R - L, 111, 10, 10, 'F');
  text(label, L + 16, y + 21, 10, '#E6E7DE');
  text(answer, L + 16, y + 51, Math.min(24, 770 / answer.length), lime, true);
  metrics.forEach(([key, value], i) => {
    const x = L + 16 + i * 245;
    text(key, x, y + 77, 9, '#D4D9D0');
    text(value, x, y + 96, Math.min(12, 370 / value.length), '#F4F1E9', true);
  });
  y += 128;
  heading('Inputs');
  table(null, inputs, false);
  heading('Worked solution');
  paragraph(lesson.formula, olive, true);
  lesson.steps.forEach(([title, value], i) => {
    room(52);
    paragraph(i + 1 + '. ' + title, ink, true);
    paragraph(value);
    y += 2;
  });
  if (lesson.journal.length) {
    room(159);
    heading('Illustrative journal entry');
    paragraph(lesson.journalNote);
    table(['Account', 'Debit', 'Credit'], model.journal);
  }
  room(100);
  heading('Assumptions');
  paragraph(lesson.note);
  if (model.hint) paragraph(model.hint);
  paragraph(
    'All amounts are in ' +
      currency +
      ' unless stated otherwise. Calculations use unrounded inputs. Figures are rounded for display. Estimates exclude taxes and fees.',
  );
  if (rows.length) {
    if (y > H - 222) page();
    heading('Calculation schedule');
    table(headers, rows, true, highlight == null ? null : String(highlight));
  }
  const total = doc.getNumberOfPages();
  for (let k = 1; k <= total; k++) {
    doc.setPage(k);
    doc.setFillColor(ink);
    doc.rect(0, 0, W, 60, 'F');
    doc.setFillColor(lime);
    doc.triangle(L, 21, L + 9, 39, L + 13, 32, 'F');
    doc.triangle(L + 9, 39, L + 18, 21, L + 24, 21, 'F');
    text('Vela', L + 33, 37, 18, '#F4F1E9', true);
    text('FINANCIAL REPORT     /     ' + currency, R, 35, 10, lime, true, 'right');
    doc.setDrawColor('#D4D7CA');
    doc.line(L, H - 43, R, H - 43);
    text(date + '    /    ' + title, L, H - 26, 9, quiet);
    text(k + ' / ' + total, R, H - 26, 9, quiet, false, 'right');
  }
  return doc;
}
if (typeof module !== 'undefined') module.exports = makeReport;
if (typeof document !== 'undefined') {
  const script = (src) =>
    new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  const font = async (path) => {
    const r = await fetch(path);
    if (!r.ok) throw Error('Font unavailable');
    const bytes = new Uint8Array(await r.arrayBuffer());
    let string = '';
    for (let i = 0; i < bytes.length; i += 8192)
      string += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(string);
  };
  let resources;
  function reportModel() {
    const places = studying ? precision : 2;
    const inputs = [];
    for (const item of all('#fields .field,#fields .optRow,#fields .valueRow,#fields .checkLine')) {
      const label = item.querySelector('label')?.textContent || item.firstElementChild?.textContent;
      const select = item.querySelector('select');
      const input = item.querySelector('input');
      if (input?.type === 'checkbox') {
        inputs.push(['Calculate rate', input.checked ? 'Yes' : 'No']);
        continue;
      }
      if (input) {
        const suffix = item.querySelector('.fieldBox')?.textContent || '';
        const unit = select
          ? select.selectedOptions[0].textContent
          : suffix.includes('%')
            ? '%'
            : /(years|months|units)/.exec(suffix)?.[0] || '';
        const key =
          item.closest('.entries') && mode === 'dep'
            ? (state.dep.method === 'hours' ? 'Hours, ' : 'Units, ') + label
            : label;
        inputs.push([key, input.value + ' ' + unit]);
      } else if (select) inputs.push([label, select.selectedOptions[0].textContent]);
    }
    const lesson = working(mode, state[mode], result, places);
    return {
      title: $('h1').textContent,
      currency,
      date: new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }),
      label: $('#outputLabel').textContent,
      answer: answerText(result),
      metrics: [1, 2].map((i) => [$('#lab' + i).textContent, $('#val' + i).textContent]),
      inputs,
      lesson,
      journal: journalRows(lesson.journal, places),
      hint: result.hint,
      headers: headers(),
      highlight: result.highlight,
      rows: (result.sheet || result.rows).map((row) =>
        row.map((v, i) => (i === 0 || i === result.rawColumn ? String(v) : number(v, places))),
      ),
    };
  }
  $('#pdf').onclick = async () => {
    if (!result) return;
    const b = $('#pdf'),
      initial = b.innerHTML;
    b.disabled = true;
    b.textContent = 'Preparing…';
    try {
      const m = reportModel();
      resources ??= Promise.all([
        script('vendor/pdf.js').then(() => script('vendor/tables.js')),
        font('vendor/DejaVuSans.ttf'),
        font('vendor/DejaVuSans-Bold.ttf'),
      ]);
      const [, regular, bold] = await resources;
      const doc = makeReport(window.jspdf.jsPDF, [regular, bold], m);
      doc.save('Vela-' + m.title.replaceAll(' ', '-') + '-' + m.currency + '.pdf');
    } catch (error) {
      resources = null;
      toast('The report could not be created. Please try again.');
      console.error(error);
    } finally {
      b.disabled = !result;
      b.innerHTML = initial;
    }
  };
}
