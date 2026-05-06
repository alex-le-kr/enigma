'use strict';
(function () {

  // ── Constants ──────────────────────────────────────────────────────────────
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const RL = () => LETTERS[Math.floor(Math.random() * 26)];
  const ROTOR_POOL = ['I', 'II', 'III', 'IV', 'V'];
  const REFLECTORS_I      = ['A', 'B', 'C'];
  const REFLECTORS_M4     = ['B-thin', 'C-thin'];
  const REFLECTOR_LABELS  = { 'B-thin': 'Bruno dünn', 'C-thin': 'Cäsar dünn' };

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
  const ksPrintBtn      = document.getElementById('ks-print-btn');
  const ksSeedInput     = document.getElementById('ks-seed-input');
  const ksSeedError     = document.getElementById('ks-seed-error');
  const ksRestoreBtn    = document.getElementById('ks-restore-btn');
  const ksRestoreToggle = document.getElementById('ks-restore-toggle');
  const ksRestoreBody   = document.getElementById('ks-restore-body');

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
      opt.textContent = REFLECTOR_LABELS[r] || r;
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

  // ── Seeded PRNG (xorshift64, two 32-bit halves) ───────────────────────────
  // Returns a factory that produces deterministic numbers from a seed.
  function makePrng(seedHi, seedLo) {
    let hi = ((seedHi & 0x0FFFFFFF) >>> 0) || 1; // mask top 4 meta bits
    let lo = seedLo >>> 0 || 1;
    return function next() {
      // xorshift64: mix hi/lo with three shift pairs
      let t = hi ^ (hi << 17);
      hi = lo;
      lo = (lo ^ (lo >>> 26)) ^ (t ^ (t >>> 7));
      // combine into [0,1)
      return ((hi >>> 0) * 2.3283064365386963e-10 + (lo >>> 0) * 5.421010862427522e-20);
    };
  }

  // ── Wordlist (loaded from CSV embedded at build time) ─────────────────────
  // We load wordlist_seed.csv lazily the first time it is needed.
  let _wordlist = null;
  async function getWordlist() {
    if (_wordlist) return _wordlist;
    const resp = await fetch('wordlist_seed.csv');
    const text = await resp.text();
    _wordlist = text.trim().split('\n').map(line => {
      const comma = line.indexOf(',');
      return line.slice(comma + 1).trim();
    });
    return _wordlist;
  }

  // ── Seed ↔ word-phrase encoding ───────────────────────────────────────────
  // Wordlist has 1024 entries (2^10). 7 words × 10 bits = 70 bits total.
  // Bit layout of the 64-bit seed (seedHi:seedLo):
  //   bits 63-61 (top 3 of seedHi): model + reflector index (see SEED_META_* below)
  //   bit  60   : extra wheel for M4 (0=Beta, 1=Gamma); ignored for Enigma I
  //   bits 59-0 : random entropy for PRNG
  // The 7th word's lower 6 bits carry a checksum (sum of indices 0-5, mod 64).
  // The 7th word's upper 4 bits carry bits 3-0 of the seed (bottom of seedLo).

  // Meta encoding: bits 63-61 = model<<2 | reflectorIdx (2 bits each would exceed 3 bits,
  // so we encode as a combined index 0-7):
  //   model=EnigmaI : reflectors A=0, B=1, C=2  → meta 0,1,2
  //   model=M4      : reflectors B-thin=3, C-thin=4 → meta 3,4
  //   (values 5-7 reserved)
  const SEED_META_ENCODE = {
    'Enigma I': { 'A': 0, 'B': 1, 'C': 2 },
    'M4':       { 'B-thin': 3, 'C-thin': 4 },
  };
  const SEED_META_DECODE = [
    { model: 'Enigma I', reflector: 'A' },
    { model: 'Enigma I', reflector: 'B' },
    { model: 'Enigma I', reflector: 'C' },
    { model: 'M4',       reflector: 'B-thin' },
    { model: 'M4',       reflector: 'C-thin' },
  ];
  const SEED_EXTRA_ENCODE = { 'Beta': 0, 'Gamma': 1 };
  const SEED_EXTRA_DECODE = ['Beta', 'Gamma'];

  function packMeta(model, reflector, extra) {
    const meta = (SEED_META_ENCODE[model] || {})[reflector] ?? 1; // default B
    const extraBit = model === 'M4' ? (SEED_EXTRA_ENCODE[extra] ?? 0) : 0;
    // top 4 bits of seedHi: bits 31-29 = meta (3 bits), bit 28 = extraBit
    return { metaBits: (meta << 1) | extraBit }; // 4 bits total
  }

  function unpackMeta(seedHi) {
    const metaBits = (seedHi >>> 28) & 0xF;  // top 4 bits
    const meta     = (metaBits >>> 1) & 0x7; // bits 3-1
    const extraBit =  metaBits & 0x1;        // bit 0
    const decoded  = SEED_META_DECODE[meta] || SEED_META_DECODE[1];
    return {
      model:     decoded.model,
      reflector: decoded.reflector,
      extra:     SEED_EXTRA_DECODE[extraBit],
    };
  }

  function seedToWords(seedHi, seedLo, wordlist) {
    // Bit layout (MSB first across 64 bits):
    // [idx0=bits63-54][idx1=53-44][idx2=43-34][idx3=33-24]
    // [idx4=23-14][idx5=13-4][lower 4 bits of seedLo | 6-bit checksum = idx6]
    const b = [
      (seedHi >>> 22) & 0x3FF,
      (seedHi >>> 12) & 0x3FF,
      (seedHi >>>  2) & 0x3FF,
      (((seedHi & 0x3) << 8) | (seedLo >>> 24)) & 0x3FF,
      (seedLo >>> 14) & 0x3FF,
      (seedLo >>>  4) & 0x3FF,
    ];
    const lastBits = (seedLo & 0xF);
    const checksum = (b[0]+b[1]+b[2]+b[3]+b[4]+b[5]) & 0x3F;
    b.push(((lastBits << 6) | checksum) & 0x3FF);
    return b.map(i => wordlist[i % 1024]);
  }

  function wordsToSeed(words, wordlist) {
    if (words.length !== 7) return null;
    const lookup = new Map(wordlist.map((w, i) => [w.toLowerCase(), i]));
    const indices = words.map(w => {
      const idx = lookup.get(w.toLowerCase());
      return idx === undefined ? -1 : idx;
    });
    if (indices.some(i => i < 0)) return null;

    const checksum = indices[6] & 0x3F;
    const expected = (indices[0]+indices[1]+indices[2]+indices[3]+indices[4]+indices[5]) & 0x3F;
    if (checksum !== expected) return null;

    const lastBits = (indices[6] >> 6) & 0xF;
    const seedHi = ((indices[0] << 22) | (indices[1] << 12) | (indices[2] << 2) | (indices[3] >> 8)) >>> 0;
    const seedLo = (((indices[3] & 0xFF) << 24) | (indices[4] << 14) | (indices[5] << 4) | lastBits) >>> 0;
    return { seedHi, seedLo };
  }

  // ── Seeded generation helpers ─────────────────────────────────────────────
  function rng(prng) { return prng(); }

  function seededRotors(prng) {
    const pool = [...ROTOR_POOL];
    const chosen = [];
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(prng() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    return chosen;
  }

  function seededRings(prng) {
    return [
      LETTERS[Math.floor(prng() * 26)],
      LETTERS[Math.floor(prng() * 26)],
      LETTERS[Math.floor(prng() * 26)],
    ];
  }

  function seededPlugboard(prng) {
    const arr = LETTERS.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const pairs = [];
    for (let i = 0; i < 20; i += 2) pairs.push(arr[i] + arr[i + 1]);
    return pairs;
  }

  function seededKenngruppen(prng) {
    const groups = [];
    for (let g = 0; g < 4; g++) {
      let s = '';
      for (let i = 0; i < 3; i++) s += LETTERS[Math.floor(prng() * 26)].toLowerCase();
      groups.push(s);
    }
    return groups;
  }

  function daysInMonth(month0, year) {
    return new Date(year, month0 + 1, 0).getDate();
  }

  // ── Build row data for all days in month ──────────────────────────────────
  function generateRows(month0, year, isM4, extraWheel, seedHi, seedLo) {
    const prng = makePrng(seedHi, seedLo);
    const days = daysInMonth(month0, year);
    const rows = [];
    for (let d = days; d >= 1; d--) {
      rows.push({
        day:        d,
        rotors:     seededRotors(prng),
        rings:      seededRings(prng),
        plugs:      seededPlugboard(prng),
        kenn:       seededKenngruppen(prng),
        extraWheel: isM4 ? extraWheel : null,
      });
    }
    return rows;
  }

  // ── Stamp SVG ─────────────────────────────────────────────────────────────
  function xmlEscape(str) {
    return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
              .replace(/[^\x00-\x7F]/g, c => '&#' + c.charCodeAt(0) + ';');
  }

  function buildStampSvg(words) {
    // outer ring: words[0..3], inner ring: words[4..6]
    const outerText = '&#xB7; ' + words.slice(0,4).map(xmlEscape).join(' &#xB7; ') + ' &#xB7;';
    const innerText = '&#xB7; ' + words.slice(4).map(xmlEscape).join(' &#xB7; ') + ' &#xB7;';

    const whalePaths = `
      <path d="M384,162.133c9.412,0,17.067-7.654,17.067-17.067c0-9.412-7.654-17.067-17.067-17.067c-9.412,0-17.067,7.654-17.067,17.067C366.933,154.479,374.588,162.133,384,162.133z"/>
      <path d="M418.133,85.333c14.114,0,25.6-11.486,25.6-25.6s-11.486-25.6-25.6-25.6s-25.6,11.486-25.6,25.6S404.019,85.333,418.133,85.333z M418.133,51.2c4.71,0,8.533,3.831,8.533,8.533s-3.823,8.533-8.533,8.533s-8.533-3.831-8.533-8.533S413.423,51.2,418.133,51.2z"/>
      <path d="M392.533,209.067c0,7.057,5.743,12.8,12.8,12.8s12.8-5.743,12.8-12.8c0-7.057-5.743-12.8-12.8-12.8S392.533,202.01,392.533,209.067z"/>
      <path d="M477.867,256H230.4c-90.368,0-93.73-79.838-93.858-153.6H204.8c18.825,0,34.133,15.309,34.133,34.133v34.133H204.8c-18.825,0-34.133-15.309-34.133-34.133V128c0-4.71-3.814-8.533-8.533-8.533S153.6,123.29,153.6,128v8.533c0,28.237,22.963,51.2,51.2,51.2h42.667c4.719,0,8.533-3.823,8.533-8.533v-42.667c0-28.237-22.963-51.2-51.2-51.2h-68.267V51.2c0-28.237-22.963-51.2-51.2-51.2H42.667c-4.719,0-8.533,3.823-8.533,8.533V51.2c0,13.133,5.632,30.327,21.427,39.177c4.13,2.295,9.318,0.836,11.614-3.277c2.313-4.105,0.845-9.31-3.268-11.614C54.545,70.238,51.2,59.503,51.2,51.2V17.067h34.133c18.825,0,34.133,15.309,34.133,34.133v34.731C73.549,91.998,0,145.587,0,264.533c0,92.57,56.286,178.509,133.837,204.365c0.896,0.299,1.801,0.435,2.697,0.435c3.576,0,6.904-2.261,8.09-5.837c1.493-4.463-0.922-9.301-5.393-10.795C68.437,429.107,17.067,349.969,17.067,264.533c0-106.633,62.549-155.162,102.409-161.382c0.179,74.53,4.454,169.916,110.925,169.916h247.467c9.404,0,17.067,7.654,17.067,17.067v8.533c0,16.631-2.082,33.143-6.195,49.075c-1.169,4.565,1.579,9.216,6.135,10.394c0.717,0.179,1.434,0.265,2.142,0.265c3.797,0,7.27-2.551,8.26-6.4c4.454-17.323,6.724-35.268,6.724-53.333v-8.533C512,271.309,496.691,256,477.867,256z"/>
      <path d="M486.4,375.467H349.867c-61.227,0-74.47,33.877-76.305,39.782c-2.731,6.315-32.87,72.158-107.119,79.095l29.218-73.037c1.749-4.386-0.384-9.344-4.762-11.102c-4.352-1.732-9.344,0.384-11.093,4.753l-34.133,85.333c-1.05,2.628-0.725,5.615,0.862,7.953c1.587,2.347,4.232,3.755,7.066,3.755c97.382,0,135.518-89.711,135.893-90.615c0.154-0.384,0.282-0.777,0.384-1.178c0.051-0.171,2.927-10.598,17.323-18.603v67.729c0,4.71,3.814,8.533,8.533,8.533s8.533-3.823,8.533-8.533v-74.112c7.049-1.647,15.462-2.688,25.6-2.688h8.533v64c0,4.71,3.814,8.533,8.533,8.533s8.533-3.823,8.533-8.533v-64H409.6v25.6c0,4.71,3.814,8.533,8.533,8.533s8.533-3.823,8.533-8.533v-25.6h46.003c-33.775,62.618-100.651,102.4-174.003,102.4h-51.2c-4.719,0-8.533,3.823-8.533,8.533s3.814,8.533,8.533,8.533h51.2c84.642,0,161.391-48.87,195.507-124.493c1.195-2.637,0.964-5.7-0.606-8.132C491.998,376.934,489.301,375.467,486.4,375.467z"/>
      <path d="M392.789,332.8c0-4.71-3.823-8.533-8.533-8.533h-0.094c-4.702,0-8.482,3.823-8.482,8.533c0,4.71,3.857,8.533,8.576,8.533C388.966,341.333,392.789,337.51,392.789,332.8z"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="120" height="120"
        style="transform:rotate(30deg); opacity:0.85; display:block;">
  <defs>
    <!-- Outer text arc r=112 -->
    <path id="sa-outer" d="M 150,38 A 112,112 0 0 1 262,150 A 112,112 0 0 1 150,262 A 112,112 0 0 1 38,150 A 112,112 0 0 1 150,38"/>
    <!-- Inner text arc r=90 -->
    <path id="sa-inner" d="M 150,60 A 90,90 0 0 1 240,150 A 90,90 0 0 1 150,240 A 90,90 0 0 1 60,150 A 90,90 0 0 1 150,60"/>
  </defs>
  <!-- Outer border ring: 4pt -->
  <circle cx="150" cy="150" r="138" fill="none" stroke="#2d4a1e" stroke-width="4"/>
  <!-- Gap 2pt then thin ring: 1pt -->
  <circle cx="150" cy="150" r="133" fill="none" stroke="#2d4a1e" stroke-width="1"/>

  <!-- Outer text: 4 words -->
  <text font-family="Arial Narrow, Arial, sans-serif" font-size="18" font-weight="bold"
        letter-spacing="4" fill="#8b1a1a">
    <textPath href="#sa-outer" startOffset="0%">${outerText}</textPath>
  </text>
  <!-- Inner text: 3 words -->
  <text font-family="Arial Narrow, Arial, sans-serif" font-size="18" font-weight="bold"
        letter-spacing="4" fill="#8b1a1a">
    <textPath href="#sa-inner" startOffset="0%">${innerText}</textPath>
  </text>
  <!-- Whale, slightly smaller: scale 0.29 instead of 0.332 -->
  <g transform="translate(150,150) scale(0.29) translate(-256,-256)" fill="#2d4a1e">
    ${whalePaths}
  </g>
</svg>`;
  }

  // ── Render document HTML ───────────────────────────────────────────────────
  function renderDoc(rows, opts) {
    const { unit, direction, number, copy, reflector, model, month0, year, lang, seedWords } = opts;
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
    const rotorCols = isM4 ? 5 : 4;  // UKW + [Zus.] + L + M + R
    const ringCols  = isM4 ? 4 : 3;  // [Zus.] + L + M + R

    const REFL_DISPLAY_DE = { 'B-thin': 'B-dünn', 'C-thin': 'C-dünn' };
    const displayReflector = isDE ? (REFL_DISPLAY_DE[reflector] || reflector) : reflector;

    // Build table rows HTML
    let rowsHtml = '';
    rows.forEach(row => {
      const rotorCells = isM4
        ? `<td>${displayReflector}</td><td>${row.extraWheel}</td><td>${row.rotors[0]}</td><td>${row.rotors[1]}</td><td>${row.rotors[2]}</td>`
        : `<td>${displayReflector}</td><td>${row.rotors[0]}</td><td>${row.rotors[1]}</td><td>${row.rotors[2]}</td>`;

      const ringCells = isM4
        ? `<td>A</td><td>${row.rings[0]}</td><td>${row.rings[1]}</td><td>${row.rings[2]}</td>`
        : `<td>${row.rings[0]}</td><td>${row.rings[1]}</td><td>${row.rings[2]}</td>`;

      // Plugboard: 10 pairs split across columns
      const plugStr = row.plugs.join(' ');

      rowsHtml += `
        <tr>
          <td class="ks-day">${row.day}.</td>
          ${rotorCells}
          ${ringCells}
          <td class="ks-stecker">${plugStr}</td>
          <td class="ks-kenn">${row.kenn.join(' ')}</td>
        </tr>`;
    });

    // Rotor header cells (UKW always shown as first column)
    const rotorHeaders = isM4
      ? `<th>UKW</th><th>Zus.</th><th>L</th><th>M</th><th>R</th>`
      : `<th>UKW</th><th>L</th><th>M</th><th>R</th>`;
    const ringHeaders = isM4
      ? `<th>Zus.</th><th>L</th><th>M</th><th>R</th>`
      : `<th>L</th><th>M</th><th>R</th>`;

    const stampHtml = seedWords ? buildStampSvg(seedWords) : '';

    return `
<div class="ks-doc">
  <div class="ks-doc-header">
    <div class="ks-secret-block">
      <div class="ks-secret-title">${secLabel}</div>
      <div>${noPlane}</div>
    </div>
    <div class="ks-main-title">
      ${displayUnit} ${displayDir} ${nrLabel} ${displayNr}
      <div class="ks-month-line">${monthName} ${year}</div>
    </div>
    <div class="ks-copy-block">
      ${nrLabel}&nbsp;${displayCopy}<br>
      <span style="font-size:0.65rem;">${exLabel}&nbsp;${displayCopy}</span>
    </div>
  </div>
  ${stampHtml ? `<div class="ks-stamp-block">${stampHtml}</div>` : ''}

  <table class="ks-table">
    <thead>
      <tr>
        <th>${colDatum}</th>
        <th colspan="${rotorCols}">${colWalzen}</th>
        <th colspan="${ringCols}">${colRing}</th>
        <th class="ks-th-wide">${colSteck}</th>
        <th>${colKenn}</th>
      </tr>
      <tr>
        <th></th>
        ${rotorHeaders}
        ${ringHeaders}
        <th></th>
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
  ksGenBtn.addEventListener('click', async () => {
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

    const model  = ksModel.value;
    const isM4   = model === 'M4';
    const month0 = parseInt(ksMonth.value, 10);
    const year   = parseInt(ksYear.value,  10);

    // Generate a fresh random seed (lower 60 bits random, top 4 bits = metadata)
    const { metaBits } = packMeta(model, ksReflector.value, ksExtra.value);
    const randHi = (Math.random() * 0x0FFFFFFF) >>> 0; // 28 random bits
    const seedHi = ((metaBits << 28) | randHi) >>> 0;
    const seedLo = (Math.random() * 0xFFFFFFFF) >>> 0;

    const wordlist  = await getWordlist();
    const seedWords = seedToWords(seedHi, seedLo, wordlist);
    const rows      = generateRows(month0, year, isM4, ksExtra.value, seedHi, seedLo);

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
      seedWords,
    });

    ksPreview.innerHTML = html;
    ksPreviewWrap.style.display = '';
    savePrefs();
  });

  // ── Restore from seed words ───────────────────────────────────────────────
  ksRestoreBtn.addEventListener('click', async () => {
    ksSeedError.textContent = '';
    const raw   = ksSeedInput.value.trim();
    const words = raw.split(/[\s,;]+/).filter(Boolean);
    if (words.length !== 7) {
      ksSeedError.textContent = 'Bitte genau 7 Wörter eingeben.';
      return;
    }
    const wordlist = await getWordlist();
    const result   = wordsToSeed(words, wordlist);
    if (!result) {
      ksSeedError.textContent = 'Ungültige Wörter oder Prüfsumme stimmt nicht überein.';
      return;
    }

    const { model, reflector, extra } = unpackMeta(result.seedHi);
    const isM4   = model === 'M4';
    const month0 = parseInt(ksMonth.value, 10);
    const year   = parseInt(ksYear.value,  10);
    const numVal  = ksNumber.value.trim();
    const copyVal = ksCopy.value.trim();

    // Sync Maschineneinstellungen form to match restored seed
    ksModel.value = model === 'M4' ? 'M4' : 'Enigma I';
    updateReflectorOptions();
    ksReflector.value = reflector;
    if (isM4) ksExtra.value = extra;
    savePrefs();

    const seedWords = seedToWords(result.seedHi, result.seedLo, wordlist);
    const rows      = generateRows(month0, year, isM4, extra, result.seedHi, result.seedLo);

    const html = renderDoc(rows, {
      unit:      ksUnit.value.trim(),
      direction: ksDirection.value.trim(),
      number:    numVal,
      copy:      copyVal,
      reflector,
      model,
      month0,
      year,
      lang:      ksLang.value,
      seedWords,
    });

    ksPreview.innerHTML = html;
    ksPreviewWrap.style.display = '';
    ksPreviewWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // ── Restore card toggle ────────────────────────────────────────────────────
  function i18nStr(key) {
    return (window._i18n && window._i18n(key)) || ksRestoreToggle.dataset.i18nFallback || key;
  }

  ksRestoreToggle.addEventListener('click', () => {
    const isOpen = ksRestoreBody.style.display === 'none';
    ksRestoreBody.style.display = isOpen ? '' : 'none';
    ksRestoreToggle.setAttribute('data-i18n', isOpen ? 'btn-collapse' : 'btn-expand');
    ksRestoreToggle.textContent = isOpen
      ? (window._i18n?.('btn-collapse') || '▲ Einklappen')
      : (window._i18n?.('btn-expand')   || '▼ Ausklappen');
  });

  // ── Init ───────────────────────────────────────────────────────────────────
  populateMonthYear();
  applyPlaceholders();
  loadPrefs();
  updateReflectorOptions();

})();
