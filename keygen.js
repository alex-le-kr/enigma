'use strict';
(function () {

  // ── Constants ──────────────────────────────────────────────────────────────
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const RL = () => LETTERS[Math.floor(Math.random() * 26)];
  const ROTOR_POOL = ['I', 'II', 'III', 'IV', 'V'];
  const REFLECTORS_I  = ['A', 'B', 'C'];
  const REFLECTORS_M4 = ['B-thin', 'C-thin'];

  const LS_KEY = 'enigma-keygen-prefs';

  const DEFAULTS = {
    unit:      'Heeres-Stabs-Maschinenschlüssel',
    direction: 'Süd',
    number:    '70',
    copy:      '1',
  };

  const MONTH_NAMES_DE = ['Januar','Februar','März','April','Mai','Juni',
                          'Juli','August','September','Oktober','November','Dezember'];
  const MONTH_NAMES_EN = ['January','February','March','April','May','June',
                          'July','August','September','October','November','December'];

  // ── DOM refs ───────────────────────────────────────────────────────────────
  const ksUnit        = document.getElementById('ks-unit');
  const ksDirection   = document.getElementById('ks-direction');
  const ksNumber      = document.getElementById('ks-number');
  const ksCopy        = document.getElementById('ks-copy');
  const ksModel       = document.getElementById('ks-model');
  const ksReflector   = document.getElementById('ks-reflector');
  const ksExtraRow    = document.getElementById('ks-extra-row');
  const ksExtra       = document.getElementById('ks-extra');
  const ksMonth       = document.getElementById('ks-month');
  const ksYear        = document.getElementById('ks-year');
  const ksLang        = document.getElementById('ks-lang');
  const ksGenBtn      = document.getElementById('ks-generate-btn');
  const ksError       = document.getElementById('ks-error');
  const ksNumberError = document.getElementById('ks-number-error');
  const ksCopyError   = document.getElementById('ks-copy-error');
  const ksPreviewWrap = document.getElementById('ks-preview-wrap');
  const ksPreview     = document.getElementById('ks-preview');
  const ksPrintBtn    = document.getElementById('ks-print-btn');

  // ── Populate month / year dropdowns ───────────────────────────────────────
  function populateMonthYear() {
    const now = new Date();
    const curMonth = now.getMonth(); // 0-based
    const curYear  = now.getFullYear();

    MONTH_NAMES_DE.forEach((name, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = name;
      if (i === curMonth) opt.selected = true;
      ksMonth.appendChild(opt);
    });

    for (let y = curYear - 2; y <= curYear + 2; y++) {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      if (y === curYear) opt.selected = true;
      ksYear.appendChild(opt);
    }
  }

  // ── Reflector options driven by model ─────────────────────────────────────
  function updateReflectorOptions() {
    const isM4 = ksModel.value === 'M4';
    ksReflector.innerHTML = '';
    (isM4 ? REFLECTORS_M4 : REFLECTORS_I).forEach((r, i) => {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = r;
      if (r === 'B' || r === 'B-thin') opt.selected = true;
      ksReflector.appendChild(opt);
    });
    ksExtraRow.style.display = isM4 ? '' : 'none';
  }

  ksModel.addEventListener('change', updateReflectorOptions);

  // ── Placeholder / localStorage persistence ────────────────────────────────
  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      ksUnit.value      = saved.unit      || '';
      ksDirection.value = saved.direction || '';
      ksNumber.value    = saved.number    || '';
      ksCopy.value      = saved.copy      || '';
      if (saved.model) ksModel.value = saved.model;
      if (saved.lang)  ksLang.value  = saved.lang;
      if (saved.extra) ksExtra.value = saved.extra;
    } catch(e) {}

    // Inherit extra wheel from current machine config if available
    if (window.currentConfig && window.currentConfig.model === 'M4') {
      const extra = window.currentConfig.rotors && window.currentConfig.rotors[0];
      if (extra === 'Beta' || extra === 'Gamma') ksExtra.value = extra;
    }
  }

  function savePrefs() {
    const obj = {
      unit:      ksUnit.value,
      direction: ksDirection.value,
      number:    ksNumber.value,
      copy:      ksCopy.value,
      model:     ksModel.value,
      lang:      ksLang.value,
      extra:     ksExtra.value,
    };
    try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); } catch(e) {}
  }

  // Show placeholder text when field is empty
  function applyPlaceholders() {
    ksUnit.placeholder      = DEFAULTS.unit;
    ksDirection.placeholder = DEFAULTS.direction;
    ksNumber.placeholder    = DEFAULTS.number;
    ksCopy.placeholder      = DEFAULTS.copy;
  }

  [ksUnit, ksDirection, ksNumber, ksCopy, ksModel, ksExtra, ksLang].forEach(el => {
    el.addEventListener('change', savePrefs);
    el.addEventListener('input',  savePrefs);
  });

  // Numeric-only enforcement
  function numericOnly(input, errorEl, errKey) {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/[^0-9]/g, '');
      if (input.value === '') {
        errorEl.textContent = '';
      }
    });
  }
  numericOnly(ksNumber, ksNumberError, 'error-ks-number');
  numericOnly(ksCopy,   ksCopyError,   'error-ks-copy');

  // ── Random generation helpers ──────────────────────────────────────────────
  function randomRotors() {
    const pool = [...ROTOR_POOL];
    const chosen = [];
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    return chosen; // [left, mid, right]
  }

  function randomRings() {
    return [RL(), RL(), RL()];
  }

  function randomPlugboard() {
    // Exactly 10 pairs, Fisher-Yates
    const arr = LETTERS.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const pairs = [];
    for (let i = 0; i < 20; i += 2) pairs.push(arr[i] + arr[i + 1]);
    return pairs; // array of 10 two-letter strings
  }

  function randomKenngruppen() {
    // 4 random 3-letter lowercase groups
    const groups = [];
    for (let g = 0; g < 4; g++) {
      let s = '';
      for (let i = 0; i < 3; i++) s += LETTERS[Math.floor(Math.random() * 26)].toLowerCase();
      groups.push(s);
    }
    return groups;
  }

  function daysInMonth(month0, year) {
    return new Date(year, month0 + 1, 0).getDate();
  }

  // ── Build row data for all days in month ──────────────────────────────────
  function generateRows(month0, year, isM4, extraWheel) {
    const days = daysInMonth(month0, year);
    const rows = [];
    for (let d = days; d >= 1; d--) {
      const rotors = randomRotors();
      const rings  = randomRings();
      const plugs  = randomPlugboard();
      const kenn   = randomKenngruppen();
      rows.push({ day: d, rotors, rings, plugs, kenn, extraWheel: isM4 ? extraWheel : null });
    }
    return rows;
  }

  // ── Render document HTML ───────────────────────────────────────────────────
  function renderDoc(rows, opts) {
    const { unit, direction, number, copy, reflector, model, month0, year, lang } = opts;
    const isM4 = model === 'M4';
    const isDE = lang === 'de';

    const monthName = isDE ? MONTH_NAMES_DE[month0] : MONTH_NAMES_EN[month0];
    const colDatum  = isDE ? 'Datum' : 'Date';
    const colWalzen = isDE ? 'Walzenlage' : 'Rotor Order';
    const colRing   = isDE ? 'Ringstellung' : 'Ring Settings';
    const colSteck  = isDE ? 'Steckerverbindungen' : 'Plugboard Connections';
    const colKenn   = isDE ? 'Kenngruppen' : 'Indicator Groups';
    const secLabel  = isDE ? 'Geheime Kommandosache!' : 'Secret Command Matter!';
    const noPlane   = isDE ? 'Nicht ins Flugzeug mitnehmen!' : 'Do not take on aircraft!';
    const nrLabel   = 'Nr.';
    const exLabel   = isDE ? 'Exemplar' : 'Copy';

    const displayUnit = unit || DEFAULTS.unit;
    const displayDir  = direction || DEFAULTS.direction;
    const displayNr   = number || DEFAULTS.number;
    const displayCopy = copy || DEFAULTS.copy;
    const rotorCols   = isM4 ? 4 : 3;

    // Build table rows HTML
    let rowsHtml = '';
    rows.forEach(row => {
      const rotorCells = isM4
        ? `<td>${row.extraWheel}</td><td>${row.rotors[0]}</td><td>${row.rotors[1]}</td><td>${row.rotors[2]}</td>`
        : `<td>${row.rotors[0]}</td><td>${row.rotors[1]}</td><td>${row.rotors[2]}</td>`;
      const ringCells = isM4
        ? `<td>A</td><td>${row.rings[0]}</td><td>${row.rings[1]}</td><td>${row.rings[2]}</td>`
        : `<td>${row.rings[0]}</td><td>${row.rings[1]}</td><td>${row.rings[2]}</td>`;

      // Plugboard: 10 pairs split across columns
      const plugStr = row.plugs.join(' ');

      rowsHtml += `
        <tr>
          <td class="ks-month">${monthName.substring(0,3)}</td>
          <td class="ks-day">${row.day}.</td>
          ${rotorCells}
          ${ringCells}
          <td class="ks-stecker" colspan="1">${plugStr}</td>
          <td class="ks-kenn">${row.kenn.join(' ')}</td>
        </tr>`;
    });

    // Rotor header cells
    const rotorHeaders = isM4
      ? `<th>Zus.</th><th>L</th><th>M</th><th>R</th>`
      : `<th>L</th><th>M</th><th>R</th>`;
    const ringHeaders = isM4
      ? `<th>Zus.</th><th>L</th><th>M</th><th>R</th>`
      : `<th>L</th><th>M</th><th>R</th>`;

    return `
<div class="ks-doc">
  <div class="ks-doc-header">
    <div class="ks-secret-block">
      <div class="ks-secret-title">${secLabel}</div>
      <div>${noPlane}</div>
    </div>
    <div class="ks-main-title">
      ${displayUnit} ${displayDir} ${nrLabel} ${displayNr}
    </div>
    <div class="ks-copy-block">
      ${nrLabel}&nbsp;${displayCopy}<br>
      <span style="font-size:0.65rem;">${exLabel}&nbsp;${displayCopy}</span>
    </div>
  </div>

  <table class="ks-table">
    <thead>
      <tr>
        <th colspan="2">${colDatum}</th>
        <th colspan="${rotorCols}">${colWalzen}</th>
        <th colspan="${rotorCols}">${colRing}</th>
        <th class="ks-th-wide">${colSteck}</th>
        <th>${colKenn}</th>
      </tr>
      <tr>
        <th></th><th></th>
        ${rotorHeaders}
        ${ringHeaders}
        <th style="font-size:0.65rem;">${reflector}</th>
        <th></th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</div>`;
  }

  // ── Generate button ────────────────────────────────────────────────────────
  ksGenBtn.addEventListener('click', () => {
    ksError.textContent = '';
    ksNumberError.textContent = '';
    ksCopyError.textContent = '';

    const numVal  = ksNumber.value.trim();
    const copyVal = ksCopy.value.trim();
    let valid = true;

    if (numVal && !/^\d+$/.test(numVal)) {
      ksNumberError.textContent = 'Nur Ziffern erlaubt.';
      valid = false;
    }
    if (copyVal && !/^\d+$/.test(copyVal)) {
      ksCopyError.textContent = 'Nur Ziffern erlaubt.';
      valid = false;
    }
    if (!valid) return;

    const model   = ksModel.value;
    const isM4    = model === 'M4';
    const month0  = parseInt(ksMonth.value, 10);
    const year    = parseInt(ksYear.value,  10);

    const rows = generateRows(month0, year, isM4, ksExtra.value);

    const html = renderDoc(rows, {
      unit:      ksUnit.value.trim(),
      direction: ksDirection.value.trim(),
      number:    numVal,
      copy:      copyVal,
      reflector: ksReflector.value,
      model,
      month0,
      year,
      lang:      ksLang.value,
    });

    ksPreview.innerHTML = html;
    ksPreviewWrap.style.display = '';
    savePrefs();
  });

  // ── Print ──────────────────────────────────────────────────────────────────
  ksPrintBtn.addEventListener('click', () => {
    // Move doc into a dedicated print root, print, then restore
    const doc = ksPreview.querySelector('.ks-doc');
    if (!doc) return;

    let printRoot = document.getElementById('ks-print-root');
    if (!printRoot) {
      printRoot = document.createElement('div');
      printRoot.id = 'ks-print-root';
      printRoot.style.display = 'none';
      document.body.appendChild(printRoot);
    }
    printRoot.innerHTML = '';
    printRoot.appendChild(doc.cloneNode(true));
    window.print();
  });

  // ── Sync extra wheel from current machine config when tab is focused ─────
  function syncConfigToKeySheet() {
    if (!window.currentConfig) return;
    const isM4 = window.currentConfig.model === 'M4';
    if (isM4) {
      ksModel.value = 'M4';
      const extra = window.currentConfig.rotors[0];
      if (extra === 'Beta' || extra === 'Gamma') ksExtra.value = extra;
      updateReflectorOptions();
    }
  }
  window.keygenSyncConfig = syncConfigToKeySheet;

  // ── Init ───────────────────────────────────────────────────────────────────
  populateMonthYear();
  applyPlaceholders();
  loadPrefs();
  updateReflectorOptions();

})();
