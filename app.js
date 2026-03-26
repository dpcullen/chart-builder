/* ============================================
   ChartCraft — Main Application
   ============================================ */

// ---- Color Themes ----
const THEMES = {
  corporate: ['#4F6BF6', '#6C8AFF', '#A5B4FC', '#C7D2FE', '#818CF8', '#3730A3'],
  vibrant:   ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'],
  muted:     ['#374151', '#6B7280', '#9CA3AF', '#D1D5DB', '#4B5563', '#1F2937'],
  earth:     ['#92400E', '#B45309', '#D97706', '#78350F', '#A16207', '#451A03'],
  ocean:     ['#0E7490', '#0891B2', '#06B6D4', '#155E75', '#22D3EE', '#164E63'],
  mckinsey:  ['#003A70', '#0070C0', '#00B0F0', '#89CFF0', '#005B99', '#002B52'],
};

// ---- State ----
let currentChart = null;
let state = {
  chartType: 'column',
  theme: 'corporate',
  seriesColors: [],      // per-series color overrides
  elementColors: {},      // per-element overrides: "seriesIdx-colIdx" -> color
  mode: 'chart',          // 'chart' or 'table'
};

// ---- DOM Refs ----
const $  = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// ---- Initialization ----
document.addEventListener('DOMContentLoaded', () => {
  bindModeTabs();
  bindChartTypeButtons();
  bindThemeButtons();
  bindOptionListeners();
  bindDataListeners();
  bindTableButtons();
  bindPasteModal();
  bindExport();
  updateCagrSelectors();
  updateSeriesColorList();
  renderChart();
  // Marvin table
  bindMarvinControls();
  renderMarvinDataGrid();
  renderMarvinPreview();
});

// ---- Mode Tabs ----
function bindModeTabs() {
  $$('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.mode-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.mode = tab.dataset.mode;
      const isChart = state.mode === 'chart';
      $('#chartControls').style.display = isChart ? '' : 'none';
      $('#tableControls').style.display = isChart ? 'none' : '';
      $('#chartContent').style.display = isChart ? '' : 'none';
      $('#tableContent').style.display = isChart ? 'none' : '';
      if (!isChart) {
        renderMarvinDataGrid();
        renderMarvinPreview();
      }
    });
  });
}

// ---- Chart Type Buttons ----
function bindChartTypeButtons() {
  $$('.chart-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.chart-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.chartType = btn.dataset.type;
      renderChart();
    });
  });
}

// ---- Theme Buttons ----
function bindThemeButtons() {
  $$('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.theme-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.theme = btn.dataset.theme;
      // Reset per-series overrides when theme changes
      state.seriesColors = [];
      state.elementColors = {};
      updateSeriesColorList();
      renderChart();
    });
  });
}

// ---- Series Color Picker ----
function updateSeriesColorList() {
  const { series } = getTableData();
  const themeColors = THEMES[state.theme] || THEMES.corporate;
  const container = $('#seriesColorList');
  container.innerHTML = '';

  series.forEach((s, i) => {
    const color = state.seriesColors[i] || themeColors[i % themeColors.length];
    const row = document.createElement('div');
    row.className = 'series-color-row';
    row.innerHTML = `
      <div class="series-color-swatch" style="background:${color}" data-series="${i}" title="Click to change color for ${s.label}"></div>
      <span class="series-color-label">${s.label}</span>
    `;
    container.appendChild(row);
  });

  // Bind click on swatches
  container.querySelectorAll('.series-color-swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      const idx = parseInt(swatch.dataset.series);
      const picker = $('#hiddenColorPicker');
      const currentColor = state.seriesColors[idx] || themeColors[idx % themeColors.length];
      picker.value = currentColor;
      picker.onchange = () => {
        state.seriesColors[idx] = picker.value;
        updateSeriesColorList();
        renderChart();
      };
      picker.click();
    });
  });
}

function getSeriesColor(seriesIdx) {
  const themeColors = THEMES[state.theme] || THEMES.corporate;
  return state.seriesColors[seriesIdx] || themeColors[seriesIdx % themeColors.length];
}

// ---- Options Listeners ----
function bindOptionListeners() {
  const fields = ['chartTitle', 'chartSubtitle', 'sourceNote', 'showLegend',
                  'showDataLabels', 'showGridlines', 'showCagr', 'slideLayout',
                  'fontSize', 'cagrStart', 'cagrEnd', 'cagrSeriesSelect'];
  fields.forEach(id => {
    const el = $('#' + id);
    if (el) {
      el.addEventListener('input', renderChart);
      el.addEventListener('change', () => {
        if (id === 'showCagr') {
          $('#cagrOptions').style.display = el.checked ? 'block' : 'none';
          updateCagrSelectors();
        }
        renderChart();
      });
    }
  });
}

// ---- Data Listeners ----
function bindDataListeners() {
  $('#dataTable').addEventListener('input', () => {
    updateCagrSelectors();
    updateSeriesColorList();
    renderChart();
  });
}

// ---- Table Add/Remove ----
function bindTableButtons() {
  $('#addColBtn').addEventListener('click', () => {
    const thead = $('#dataTable thead tr');
    const th = document.createElement('th');
    const colCount = thead.children.length;
    th.innerHTML = `<input type="text" value="Col ${colCount}" class="col-header-input">`;
    thead.appendChild(th);
    $$('#dataTable tbody tr').forEach(row => {
      const td = document.createElement('td');
      td.innerHTML = '<input type="number" value="0">';
      row.appendChild(td);
    });
    updateCagrSelectors();
    renderChart();
  });

  $('#addRowBtn').addEventListener('click', () => {
    const tbody = $('#dataTable tbody');
    const colCount = $('#dataTable thead tr').children.length - 1;
    const rowCount = tbody.children.length + 1;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td class="row-header"><input type="text" value="Series ${rowCount}" class="row-label-input"></td>` +
      Array(colCount).fill('<td><input type="number" value="0"></td>').join('');
    tbody.appendChild(tr);
    updateCagrSelectors();
    updateSeriesColorList();
    renderChart();
  });

  $('#removeColBtn').addEventListener('click', () => {
    const thead = $('#dataTable thead tr');
    if (thead.children.length > 2) {
      thead.removeChild(thead.lastElementChild);
      $$('#dataTable tbody tr').forEach(row => row.removeChild(row.lastElementChild));
      updateCagrSelectors();
      renderChart();
    }
  });

  $('#removeRowBtn').addEventListener('click', () => {
    const tbody = $('#dataTable tbody');
    if (tbody.children.length > 1) {
      tbody.removeChild(tbody.lastElementChild);
      updateCagrSelectors();
      updateSeriesColorList();
      renderChart();
    }
  });
}

// ---- Paste Modal ----
function bindPasteModal() {
  $('#pasteBtn').addEventListener('click', () => {
    $('#pasteModal').style.display = 'flex';
    $('#pasteArea').value = '';
    $('#pasteArea').focus();
  });
  $('#pasteCancel').addEventListener('click', () => {
    $('#pasteModal').style.display = 'none';
  });
  $('#pasteConfirm').addEventListener('click', () => {
    const raw = $('#pasteArea').value.trim();
    if (!raw) return;
    const rows = raw.split('\n').map(r => r.split('\t'));
    if (rows.length < 2 || rows[0].length < 2) {
      alert('Data must have at least 2 columns and 2 rows (header + 1 data row).');
      return;
    }
    const headers = rows[0];
    const thead = $('#dataTable thead tr');
    thead.innerHTML = '<th class="row-header"></th>' +
      headers.slice(1).map(h => `<th><input type="text" value="${escHtml(h)}" class="col-header-input"></th>`).join('');
    const tbody = $('#dataTable tbody');
    tbody.innerHTML = '';
    rows.slice(1).forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="row-header"><input type="text" value="${escHtml(row[0] || '')}" class="row-label-input"></td>` +
        row.slice(1).map(v => `<td><input type="number" value="${parseFloat(v) || 0}"></td>`).join('');
      tbody.appendChild(tr);
    });
    $('#pasteModal').style.display = 'none';
    state.seriesColors = [];
    state.elementColors = {};
    updateCagrSelectors();
    updateSeriesColorList();
    renderChart();
  });
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ---- Read Table Data ----
function getTableData() {
  const headers = [];
  $$('#dataTable thead th').forEach((th, i) => {
    if (i === 0) return;
    const inp = th.querySelector('input');
    headers.push(inp ? inp.value : '');
  });

  const series = [];
  $$('#dataTable tbody tr').forEach(row => {
    const cells = row.querySelectorAll('td');
    const label = cells[0].querySelector('input').value;
    const values = [];
    cells.forEach((td, i) => {
      if (i === 0) return;
      values.push(parseFloat(td.querySelector('input').value) || 0);
    });
    series.push({ label, values });
  });

  return { headers, series };
}

// ---- CAGR Selectors ----
function updateCagrSelectors() {
  const { headers, series } = getTableData();
  const startSel = $('#cagrStart');
  const endSel = $('#cagrEnd');
  const seriesSel = $('#cagrSeriesSelect');

  [startSel, endSel].forEach(sel => {
    const prev = sel.value;
    sel.innerHTML = headers.map((h, i) => `<option value="${i}">${h}</option>`).join('');
    if (prev && parseInt(prev) < headers.length) sel.value = prev;
  });
  if (!startSel.value) startSel.value = '0';
  if (!endSel.value) endSel.value = String(headers.length - 1);
  endSel.value = String(headers.length - 1);

  const prevSeries = seriesSel.value;
  seriesSel.innerHTML = '<option value="total">Total (sum)</option>' +
    series.map((s, i) => `<option value="${i}">${s.label}</option>`).join('');
  if (prevSeries) seriesSel.value = prevSeries;
}

// ---- Compute CAGR ----
function computeCagr(startVal, endVal, periods) {
  if (startVal <= 0 || periods <= 0) return null;
  return (Math.pow(endVal / startVal, 1 / periods) - 1) * 100;
}

// ---- Render Chart Preview ----
function renderChart() {
  const { headers, series } = getTableData();
  const type = state.chartType;
  const showLegend = $('#showLegend').checked;
  const showDataLabels = $('#showDataLabels').checked;
  const showGrid = $('#showGridlines').checked;
  const title = $('#chartTitle').value;
  const subtitle = $('#chartSubtitle').value;

  if (currentChart) currentChart.destroy();

  const ctx = $('#chartPreview').getContext('2d');

  // Resolve colors per series
  const seriesColors = series.map((_, i) => getSeriesColor(i));

  let chartJsType, datasets;
  const baseOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: !!title,
        text: subtitle ? [title, subtitle] : title,
        font: { size: 14, weight: 'bold' },
        color: '#1a1d23',
        padding: { top: 0, bottom: subtitle ? 2 : 6 },
      },
      legend: {
        display: showLegend && series.length > 1,
        position: 'bottom',
        labels: { usePointStyle: true, padding: 16, font: { size: 11 } },
      },
      datalabels: {
        display: showDataLabels,
        color: '#555',
        font: { size: 9, weight: '600' },
        anchor: 'end',
        align: 'top',
        offset: 4,
        clamp: true,
        clip: false,
        formatter: (v) => {
          if (v === null || v === undefined) return '';
          if (Array.isArray(v)) { const diff = v[1] - v[0]; return diff >= 1000 ? (diff/1000).toFixed(1) + 'k' : String(diff); }
          return v >= 1000 ? (v/1000).toFixed(1) + 'k' : v.toString();
        },
      },
    },
    layout: {
      padding: { top: 24, right: 12 },
    },
    scales: {
      x: {
        grid: { display: showGrid },
        ticks: { font: { size: 11 } },
      },
      y: {
        grid: { display: showGrid },
        ticks: { display: false },
        beginAtZero: true,
      },
    },
  };

  // Build datasets based on chart type
  if (type === 'column' || type === 'stackedColumn' || type === 'hundredPercent') {
    chartJsType = 'bar';
    datasets = series.map((s, i) => ({
      label: s.label,
      data: type === 'hundredPercent' ? computePercentData(series, i) : s.values,
      backgroundColor: resolveBarColors(i, s.values.length, seriesColors[i]),
      borderRadius: 3,
    }));
    if (type === 'stackedColumn' || type === 'hundredPercent') {
      baseOptions.scales.x.stacked = true;
      baseOptions.scales.y.stacked = true;
      if (type === 'hundredPercent') {
        baseOptions.scales.y.max = 100;
        baseOptions.plugins.datalabels.formatter = (v) => v !== null ? v.toFixed(0) + '%' : '';
      }
      baseOptions.plugins.datalabels.anchor = 'center';
      baseOptions.plugins.datalabels.align = 'center';
      baseOptions.plugins.datalabels.color = '#fff';
    }
  } else if (type === 'bar' || type === 'stackedBar') {
    chartJsType = 'bar';
    datasets = series.map((s, i) => ({
      label: s.label,
      data: s.values,
      backgroundColor: resolveBarColors(i, s.values.length, seriesColors[i]),
      borderRadius: 3,
    }));
    baseOptions.indexAxis = 'y';
    if (type === 'stackedBar') {
      baseOptions.scales.x.stacked = true;
      baseOptions.scales.y.stacked = true;
      baseOptions.plugins.datalabels.anchor = 'center';
      baseOptions.plugins.datalabels.align = 'center';
      baseOptions.plugins.datalabels.color = '#fff';
    }
  } else if (type === 'line' || type === 'area') {
    chartJsType = 'line';
    datasets = series.map((s, i) => ({
      label: s.label,
      data: s.values,
      borderColor: seriesColors[i],
      backgroundColor: type === 'area' ? hexToRgba(seriesColors[i], 0.15) : 'transparent',
      fill: type === 'area',
      tension: 0.3,
      pointRadius: 4,
      pointBackgroundColor: seriesColors[i],
      borderWidth: 2.5,
    }));
    baseOptions.plugins.datalabels.align = 'top';
  } else if (type === 'pie' || type === 'doughnut') {
    chartJsType = type === 'doughnut' ? 'doughnut' : 'pie';
    const data = series.length === 1 ? series[0].values : headers.map((_, ci) =>
      series.reduce((sum, s) => sum + (s.values[ci] || 0), 0));
    datasets = [{
      data,
      backgroundColor: headers.map((_, i) => seriesColors[i % seriesColors.length]),
      borderWidth: 2,
      borderColor: '#fff',
    }];
    delete baseOptions.scales;
    baseOptions.plugins.datalabels.anchor = 'center';
    baseOptions.plugins.datalabels.align = 'center';
    baseOptions.plugins.datalabels.color = '#fff';
    baseOptions.plugins.datalabels.font = { size: 12, weight: 'bold' };
  } else if (type === 'waterfall') {
    chartJsType = 'bar';
    const vals = series[0] ? series[0].values : [];
    const floating = [];
    let running = 0;
    vals.forEach((v, i) => {
      if (i === 0) {
        floating.push([0, v]);
        running = v;
      } else if (i === vals.length - 1) {
        floating.push([0, running + v]);
      } else {
        const start = running;
        running += v;
        floating.push([Math.min(start, running), Math.max(start, running)]);
      }
    });
    datasets = [{
      label: series[0] ? series[0].label : 'Value',
      data: floating,
      backgroundColor: vals.map((v, i) =>
        i === 0 || i === vals.length - 1 ? seriesColors[0] : (v >= 0 ? seriesColors[1 % seriesColors.length] : '#EF4444')),
      borderRadius: 3,
    }];
    baseOptions.plugins.datalabels.anchor = 'end';
    baseOptions.plugins.datalabels.align = 'end';
    baseOptions.plugins.datalabels.formatter = (v) => {
      if (Array.isArray(v)) return v[1] - v[0];
      return v;
    };
  } else if (type === 'combo') {
    chartJsType = 'bar';
    datasets = series.map((s, i) => {
      if (i === 0) {
        return {
          label: s.label,
          data: s.values,
          backgroundColor: resolveBarColors(i, s.values.length, seriesColors[0]),
          borderRadius: 3,
          type: 'bar',
          order: 2,
        };
      }
      return {
        label: s.label,
        data: s.values,
        borderColor: seriesColors[i],
        backgroundColor: 'transparent',
        type: 'line',
        tension: 0.3,
        pointRadius: 4,
        pointBackgroundColor: seriesColors[i],
        borderWidth: 2.5,
        order: 1,
        yAxisID: 'y',
      };
    });
  } else if (type === 'scatter') {
    chartJsType = 'scatter';
    const xVals = series[0] ? series[0].values : [];
    const yVals = series[1] ? series[1].values : xVals;
    datasets = [{
      label: (series[1] ? series[1].label : series[0]?.label) || 'Data',
      data: xVals.map((x, i) => ({ x, y: yVals[i] || 0 })),
      backgroundColor: seriesColors[0],
      pointRadius: 6,
    }];
    baseOptions.plugins.datalabels.display = false;
    delete baseOptions.scales.x.grid;
    delete baseOptions.scales.y.grid;
  }

  // CAGR
  if ($('#showCagr').checked && type !== 'pie' && type !== 'doughnut' && type !== 'scatter') {
    const startIdx = parseInt($('#cagrStart').value) || 0;
    const endIdx = parseInt($('#cagrEnd').value) || headers.length - 1;
    const cagrSeriesVal = $('#cagrSeriesSelect').value;
    let startVal, endVal;
    if (cagrSeriesVal === 'total') {
      startVal = series.reduce((s, sr) => s + (sr.values[startIdx] || 0), 0);
      endVal = series.reduce((s, sr) => s + (sr.values[endIdx] || 0), 0);
    } else {
      const si = parseInt(cagrSeriesVal);
      startVal = series[si] ? series[si].values[startIdx] : 0;
      endVal = series[si] ? series[si].values[endIdx] : 0;
    }
    const periods = endIdx - startIdx;
    const cagr = computeCagr(startVal, endVal, periods);
    if (cagr !== null) {
      state.cagrValue = cagr;
      state.cagrStartIdx = startIdx;
      state.cagrEndIdx = endIdx;
    }
  }

  currentChart = new Chart(ctx, {
    type: chartJsType,
    data: { labels: headers, datasets },
    options: baseOptions,
    plugins: [ChartDataLabels, cagrPlugin],
  });
}

// Resolve per-element colors for bar charts (supports double-click overrides)
function resolveBarColors(seriesIdx, count, defaultColor) {
  const colors = [];
  for (let c = 0; c < count; c++) {
    const key = `${seriesIdx}-${c}`;
    colors.push(state.elementColors[key] || defaultColor);
  }
  return colors;
}

// CAGR drawing plugin
const cagrPlugin = {
  id: 'cagrLine',
  afterDraw(chart) {
    if (!$('#showCagr').checked || !state.cagrValue) return;
    const type = state.chartType;
    if (type === 'pie' || type === 'doughnut' || type === 'scatter') return;

    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta.data || !meta.data.length) return;

    const startIdx = state.cagrStartIdx || 0;
    const endIdx = state.cagrEndIdx || meta.data.length - 1;
    if (!meta.data[startIdx] || !meta.data[endIdx]) return;

    const startX = meta.data[startIdx].x;
    const endX = meta.data[endIdx].x;
    const topY = chart.scales.y ? chart.scales.y.top : chart.chartArea.top;
    const lineY = topY + 10;

    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(startX, lineY);
    ctx.lineTo(endX, lineY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(startX, lineY - 6); ctx.lineTo(startX, lineY + 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(endX, lineY - 6); ctx.lineTo(endX, lineY + 6); ctx.stroke();

    const midX = (startX + endX) / 2;
    ctx.fillStyle = '#EF4444';
    ctx.font = 'bold 11px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`CAGR: ${state.cagrValue.toFixed(1)}%`, midX, lineY - 4);
    ctx.restore();
  }
};

// ---- Helpers ----
function computePercentData(series, seriesIdx) {
  const colCount = series[0] ? series[0].values.length : 0;
  return Array.from({ length: colCount }, (_, ci) => {
    const total = series.reduce((sum, s) => sum + (s.values[ci] || 0), 0);
    if (total === 0) return 0;
    return ((series[seriesIdx].values[ci] || 0) / total) * 100;
  });
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ============================================
//  PowerPoint Export — Charts
// ============================================
function bindExport() {
  $('#exportBtn').addEventListener('click', exportToPptx);
  $('#exportTableBtn').addEventListener('click', exportMarvinTable);
}

function exportToPptx() {
  const { headers, series } = getTableData();
  const type = state.chartType;
  const title = $('#chartTitle').value;
  const subtitle = $('#chartSubtitle').value;
  const source = $('#sourceNote').value;
  const showLegend = $('#showLegend').checked;
  const showDataLabels = $('#showDataLabels').checked;
  const showGrid = $('#showGridlines').checked;
  const layout = $('#slideLayout').value;
  const fontSizeOpt = $('#fontSize').value;

  // Resolve colors
  const colors = series.map((_, i) => getSeriesColor(i));

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'WIDE';
  const slide = pptx.addSlide();

  // Layout positions
  let chartPos;
  switch (layout) {
    case 'full':
      chartPos = { x: 0.3, y: title ? 1.0 : 0.3, w: 12.7, h: title ? 5.8 : 6.8 }; break;
    case 'left':
      chartPos = { x: 0.3, y: title ? 1.0 : 0.3, w: 6.2, h: title ? 5.8 : 6.8 }; break;
    case 'right':
      chartPos = { x: 6.8, y: title ? 1.0 : 0.3, w: 6.2, h: title ? 5.8 : 6.8 }; break;
    case 'top':
      chartPos = { x: 0.3, y: title ? 1.0 : 0.3, w: 12.7, h: title ? 2.8 : 3.3 }; break;
    case 'bottom':
      chartPos = { x: 0.3, y: 3.5, w: 12.7, h: 3.5 }; break;
    default:
      chartPos = { x: 1.0, y: title ? 1.2 : 0.5, w: 11.3, h: title ? 5.2 : 6.2 };
  }

  // Consistent font sizing: one base size for everything, title is larger
  const numCols = headers.length;
  const numSeries = series.length;
  let baseFontSize;
  if (fontSizeOpt === 'auto') {
    if (numCols <= 4 && numSeries <= 3) baseFontSize = 11;
    else if (numCols <= 8 && numSeries <= 5) baseFontSize = 10;
    else if (numCols <= 12) baseFontSize = 9;
    else baseFontSize = 8;
  } else {
    baseFontSize = parseInt(fontSizeOpt);
  }
  const titleFontSize = Math.max(baseFontSize + 10, 18);
  const subtitleFontSize = Math.max(baseFontSize + 2, 12);

  // Title (editable text box in PPT)
  if (title) {
    slide.addText(title, {
      x: chartPos.x, y: 0.3, w: chartPos.w, h: 0.45,
      fontSize: titleFontSize, bold: true, color: '1a1d23',
      fontFace: 'Calibri',
    });
  }
  if (subtitle) {
    slide.addText(subtitle, {
      x: chartPos.x, y: 0.7, w: chartPos.w, h: 0.3,
      fontSize: subtitleFontSize, color: '6b7280',
      fontFace: 'Calibri',
    });
  }

  // Source note
  if (source) {
    slide.addText(source, {
      x: chartPos.x, y: 7.0, w: chartPos.w, h: 0.25,
      fontSize: Math.max(baseFontSize - 2, 7), color: '9CA3AF', italic: true,
      fontFace: 'Calibri',
    });
  }

  // Chart data
  const pptxChartData = buildPptxChartData(type, headers, series, colors);

  // All chart text uses baseFontSize for consistency
  const chartOpts = {
    x: chartPos.x, y: chartPos.y, w: chartPos.w, h: chartPos.h,
    showLegend: showLegend && series.length > 1,
    legendPos: 'b',
    legendFontSize: baseFontSize,
    showTitle: false,
    showValue: showDataLabels,
    dataLabelFontSize: baseFontSize,
    dataLabelColor: '333333',
    catAxisLabelFontSize: baseFontSize,
    valAxisLabelFontSize: baseFontSize,
    catGridLine: showGrid ? { color: 'E2E5EA', size: 0.5 } : { style: 'none' },
    valGridLine: showGrid ? { color: 'E2E5EA', size: 0.5 } : { style: 'none' },
    chartColors: colors.map(c => c.replace('#', '')),
    valAxisOrientation: 'minMax',
    catAxisOrientation: 'minMax',
  };

  let pptxChartType;
  if (type === 'column' || type === 'combo') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'col';
    chartOpts.barGrouping = 'clustered';
  } else if (type === 'stackedColumn') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'col';
    chartOpts.barGrouping = 'stacked';
  } else if (type === 'hundredPercent') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'col';
    chartOpts.barGrouping = 'percentStacked';
  } else if (type === 'bar') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'bar';
    chartOpts.barGrouping = 'clustered';
  } else if (type === 'stackedBar') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'bar';
    chartOpts.barGrouping = 'stacked';
  } else if (type === 'line' || type === 'area') {
    pptxChartType = type === 'area' ? pptx.ChartType.area : pptx.ChartType.line;
    chartOpts.lineSmooth = true;
    chartOpts.lineDataSymbol = 'circle';
    chartOpts.lineDataSymbolSize = 6;
  } else if (type === 'pie') {
    pptxChartType = pptx.ChartType.pie;
    chartOpts.showPercent = true;
    chartOpts.showValue = false;
    chartOpts.dataLabelFontSize = baseFontSize;
    delete chartOpts.catGridLine;
    delete chartOpts.valGridLine;
    delete chartOpts.catAxisLabelFontSize;
    delete chartOpts.valAxisLabelFontSize;
  } else if (type === 'doughnut') {
    pptxChartType = pptx.ChartType.doughnut;
    chartOpts.showPercent = true;
    chartOpts.showValue = false;
    chartOpts.dataLabelFontSize = baseFontSize;
    delete chartOpts.catGridLine;
    delete chartOpts.valGridLine;
    delete chartOpts.catAxisLabelFontSize;
    delete chartOpts.valAxisLabelFontSize;
  } else if (type === 'waterfall') {
    pptxChartType = pptx.ChartType.bar;
    chartOpts.barDir = 'col';
    chartOpts.barGrouping = 'stacked';
  } else if (type === 'scatter') {
    pptxChartType = pptx.ChartType.scatter;
    chartOpts.lineDataSymbol = 'circle';
    chartOpts.lineDataSymbolSize = 8;
    chartOpts.showValue = false;
  }

  slide.addChart(pptxChartType, pptxChartData, chartOpts);

  // CAGR annotation
  if ($('#showCagr').checked && state.cagrValue && type !== 'pie' && type !== 'doughnut') {
    const startIdx = state.cagrStartIdx || 0;
    const endIdx = state.cagrEndIdx || headers.length - 1;
    const cagrText = `CAGR: ${state.cagrValue.toFixed(1)}%`;
    const cagrX = chartPos.x + (chartPos.w * (startIdx + endIdx) / (2 * (headers.length - 1 || 1))) - 0.5;
    const cagrY = chartPos.y - 0.3;
    slide.addText(cagrText, {
      x: Math.max(cagrX, chartPos.x), y: Math.max(cagrY, 0.1),
      w: 1.5, h: 0.3,
      fontSize: baseFontSize, bold: true, color: 'EF4444',
      fontFace: 'Calibri', align: 'center',
    });
    const bracketY = chartPos.y - 0.05;
    const startX = chartPos.x + chartPos.w * startIdx / (headers.length - 1 || 1);
    const endX = chartPos.x + chartPos.w * endIdx / (headers.length - 1 || 1);
    slide.addShape(pptx.ShapeType.line, {
      x: startX + 0.2, y: bracketY, w: endX - startX - 0.2, h: 0,
      line: { color: 'EF4444', width: 1.5, dashType: 'dash' },
    });
  }

  pptx.writeFile({ fileName: `${title || 'chart'}.pptx` });
}

function buildPptxChartData(type, headers, series, colors) {
  if (type === 'pie' || type === 'doughnut') {
    const data = series.length === 1 ? series[0].values :
      headers.map((_, ci) => series.reduce((sum, s) => sum + (s.values[ci] || 0), 0));
    return [{ name: 'Data', labels: headers, values: data }];
  }

  if (type === 'waterfall') {
    const vals = series[0] ? series[0].values : [];
    const base = [], increases = [], decreases = [];
    let running = 0;
    vals.forEach((v, i) => {
      if (i === 0) { base.push(0); increases.push(v); decreases.push(0); running = v; }
      else if (i === vals.length - 1) { base.push(0); increases.push(running + v); decreases.push(0); }
      else {
        if (v >= 0) { base.push(running); increases.push(v); decreases.push(0); }
        else { base.push(running + v); increases.push(0); decreases.push(-v); }
        running += v;
      }
    });
    return [
      { name: 'Base', labels: headers, values: base },
      { name: 'Increase', labels: headers, values: increases },
      { name: 'Decrease', labels: headers, values: decreases },
    ];
  }

  if (type === 'scatter') {
    const xVals = series[0] ? series[0].values : [];
    const yVals = series[1] ? series[1].values : xVals;
    return [{ name: series[1]?.label || 'Y', values: xVals.map((x, i) => ({ x, y: yVals[i] || 0 })) }];
  }

  return series.map(s => ({ name: s.label, labels: headers, values: s.values }));
}


// ============================================
//  Marvin Table
// ============================================
let mtData = [];  // 2D array of cell text

function bindMarvinControls() {
  ['mtRows', 'mtCols', 'mtHeaderRow', 'mtHeaderCol',
   'mtRowDividers', 'mtColDividers', 'mtHeaderColor',
   'mtCellColor', 'mtTextColor', 'mtBorderRadius', 'mtCellGap'].forEach(id => {
    const el = $('#' + id);
    if (el) {
      el.addEventListener('input', () => { renderMarvinDataGrid(); renderMarvinPreview(); });
      el.addEventListener('change', () => { renderMarvinDataGrid(); renderMarvinPreview(); });
    }
  });
}

function getMarvinConfig() {
  return {
    rows: parseInt($('#mtRows').value) || 3,
    cols: parseInt($('#mtCols').value) || 3,
    headerRow: $('#mtHeaderRow').checked,
    headerCol: $('#mtHeaderCol').checked,
    rowDividers: $('#mtRowDividers').checked,
    colDividers: $('#mtColDividers').checked,
    headerColor: $('#mtHeaderColor').value,
    cellColor: $('#mtCellColor').value,
    textColor: $('#mtTextColor').value,
    borderRadius: parseInt($('#mtBorderRadius').value) || 0,
    cellGap: parseInt($('#mtCellGap').value) || 0,
  };
}

function ensureMtData(rows, cols) {
  // Grow/shrink mtData to match
  while (mtData.length < rows) mtData.push([]);
  mtData.length = rows;
  for (let r = 0; r < rows; r++) {
    while (mtData[r].length < cols) mtData[r].push('');
    mtData[r].length = cols;
  }
}

function renderMarvinDataGrid() {
  const cfg = getMarvinConfig();
  ensureMtData(cfg.rows, cfg.cols);

  const grid = $('#mtDataGrid');
  grid.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`;
  grid.innerHTML = '';

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = mtData[r][c];
      inp.placeholder = `R${r+1}C${c+1}`;
      const isHeader = (cfg.headerRow && r === 0) || (cfg.headerCol && c === 0);
      if (isHeader) inp.classList.add('mt-header-cell');
      inp.addEventListener('input', (e) => {
        mtData[r][c] = e.target.value;
        renderMarvinPreview();
      });
      grid.appendChild(inp);
    }
  }
}

function renderMarvinPreview() {
  const cfg = getMarvinConfig();
  ensureMtData(cfg.rows, cfg.cols);
  const container = $('#mtPreview');

  const gap = cfg.cellGap + 'px';
  let html = `<div class="mt-preview-table" style="grid-template-columns:repeat(${cfg.cols}, 1fr); gap:${gap}; width:100%;">`;

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      const isHeader = (cfg.headerRow && r === 0) || (cfg.headerCol && c === 0);
      const bg = isHeader ? cfg.headerColor : cfg.cellColor;
      const textColor = isHeader ? '#ffffff' : cfg.textColor;
      const radius = cfg.borderRadius + 'px';
      const text = mtData[r][c] || '';

      // Divider borders
      let borderRight = 'none';
      let borderBottom = 'none';
      if (cfg.colDividers && c < cfg.cols - 1) borderRight = '1px solid rgba(0,0,0,0.12)';
      if (cfg.rowDividers && r < cfg.rows - 1) borderBottom = '1px solid rgba(0,0,0,0.12)';

      html += `<div class="mt-preview-cell ${isHeader ? 'mt-header' : ''}"
        style="background:${bg}; color:${textColor}; border-radius:${radius};
               border-right:${borderRight}; border-bottom:${borderBottom};">
        ${escHtml(text)}
      </div>`;
    }
  }

  html += '</div>';
  container.innerHTML = html;
}

// Export Marvin Table to PPT as individual text boxes (not a table)
function exportMarvinTable() {
  const cfg = getMarvinConfig();
  ensureMtData(cfg.rows, cfg.cols);

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'WIDE';
  const slide = pptx.addSlide();

  // Table area
  const tableX = 1.0;
  const tableY = 0.8;
  const tableW = 11.3;
  const tableH = 5.5;
  const gapInches = cfg.cellGap * 0.015; // rough px to inches
  const cellW = (tableW - gapInches * (cfg.cols - 1)) / cfg.cols;
  const cellH = (tableH - gapInches * (cfg.rows - 1)) / cfg.rows;
  const borderRadiusPt = cfg.borderRadius * 1.5; // px to approx pt

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      const isHeader = (cfg.headerRow && r === 0) || (cfg.headerCol && c === 0);
      const bg = isHeader ? cfg.headerColor : cfg.cellColor;
      const textColor = isHeader ? 'FFFFFF' : cfg.textColor.replace('#', '');
      const text = mtData[r][c] || '';

      const x = tableX + c * (cellW + gapInches);
      const y = tableY + r * (cellH + gapInches);

      // Use rounded rectangle shape for each cell
      slide.addText(text, {
        x, y, w: cellW, h: cellH,
        fill: { color: bg.replace('#', '') },
        color: textColor,
        fontSize: 11,
        fontFace: 'Calibri',
        bold: isHeader,
        align: 'center',
        valign: 'middle',
        shape: pptx.ShapeType.roundRect,
        rectRadius: borderRadiusPt / 100,
      });
    }
  }

  pptx.writeFile({ fileName: 'marvin-table.pptx' });
}


// ============================================
//  Chart canvas click — double-click to color individual element
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  $('#chartPreview').addEventListener('dblclick', (e) => {
    if (!currentChart) return;
    const points = currentChart.getElementsAtEventForMode(e, 'nearest', { intersect: true }, false);
    if (points.length === 0) return;

    const pt = points[0];
    const seriesIdx = pt.datasetIndex;
    const colIdx = pt.index;
    const key = `${seriesIdx}-${colIdx}`;
    const currentColor = state.elementColors[key] || getSeriesColor(seriesIdx);

    const picker = $('#hiddenColorPicker');
    picker.value = currentColor;
    picker.onchange = () => {
      state.elementColors[key] = picker.value;
      renderChart();
    };
    picker.click();
  });
});
