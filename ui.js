'use strict';

// Thin wrapper — delegates to i18n.js once loaded, falls back to key name
function t(key) {
  return (window._i18n && window._i18n(key)) || key;
}

// ── Tab switching ──────────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(target).classList.add('active');
    if (target === 'tab-encode')      updateUnconfiguredBanner();
    if (target === 'tab-lernen')      { analyseUpdateBanner(); analyseTabFocus(); }
    if (target === 'tab-funkspruch')  { if (window.funkUpdateBanner) window.funkUpdateBanner(); }
    if (target === 'tab-keygen')      { if (window.keygenSyncConfig) window.keygenSyncConfig(); }
  });
});

// ── Model switching ────────────────────────────────────────────────────────
const modelSelect          = document.getElementById('model-select');
const rotorSlotsContainer  = document.getElementById('rotor-slots');
const reflectorSelect      = document.getElementById('reflector-select');

const ROTOR_NAMES_STANDARD = ['I', 'II', 'III', 'IV', 'V'];
const ROTOR_NAMES_EXTRA    = ['Beta', 'Gamma'];
const REFLECTORS_ENIGMA_I  = ['A', 'B', 'C'];
const REFLECTORS_M4        = ['B-thin', 'C-thin'];
const REFLECTOR_LABELS     = { 'B-thin': 'Bruno dünn', 'C-thin': 'Cäsar dünn' };

function syncRotorOptions() {
  const selects = [...rotorSlotsContainer.querySelectorAll('[data-role="rotor-name"]')]
    .filter(s => ROTOR_NAMES_STANDARD.includes(s.value));
  const chosen = new Set(selects.map(s => s.value));
  selects.forEach(sel => {
    [...sel.options].forEach(opt => {
      opt.classList.toggle('rotor-opt-taken', chosen.has(opt.value) && opt.value !== sel.value);
    });
  });
}

function buildRotorSlot(index, isExtra, defaultName) {
  const slot = document.createElement('div');
  slot.className = 'rotor-slot';
  slot.dataset.index = index;

  const label = document.createElement('div');
  label.className = 'slot-label';
  const slotKey = isExtra ? 'rotor-slot-extra-label' : 'rotor-slot-label';
  label.textContent = (t(slotKey) || (isExtra ? 'Rotor {n} (Extra)' : 'Rotor {n}')).replace('{n}', index + 1);
  slot.appendChild(label);

  const nameSelect = document.createElement('select');
  nameSelect.dataset.role = 'rotor-name';
  const options = isExtra ? ROTOR_NAMES_EXTRA : ROTOR_NAMES_STANDARD;
  options.forEach(n => {
    const opt = document.createElement('option');
    opt.value = n;
    opt.textContent = n;
    if (n === defaultName) opt.selected = true;
    nameSelect.appendChild(opt);
  });
  nameSelect.dataset.prev = defaultName;
  nameSelect.addEventListener('focus', () => {
    nameSelect.dataset.prev = nameSelect.value;
  });
  nameSelect.addEventListener('change', () => {
    if (!isExtra) {
      const newVal  = nameSelect.value;
      const prevVal = nameSelect.dataset.prev;
      // If the chosen rotor is already in another standard slot, swap
      const other = [...rotorSlotsContainer.querySelectorAll('[data-role="rotor-name"]')]
        .find(s => s !== nameSelect && ROTOR_NAMES_STANDARD.includes(s.value) && s.value === newVal);
      if (other) other.value = prevVal;
    }
    nameSelect.dataset.prev = nameSelect.value;
    syncRotorOptions();
    markSettingsDirty();
  });
  slot.appendChild(nameSelect);

  if (!isExtra) {
    const subRow = document.createElement('div');
    subRow.className = 'sub-row';

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    const ringLabel = document.createElement('label');
    ringLabel.dataset.i18n = 'label-ring';
    ringLabel.textContent = t('label-ring') || 'Ring';
    const ringSelect = document.createElement('select');
    ringSelect.className = 'small-select';
    ringSelect.dataset.role = 'ring';
    letters.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l;
      opt.textContent = l;
      ringSelect.appendChild(opt);
    });

    const posLabel = document.createElement('label');
    posLabel.dataset.i18n = 'label-start';
    posLabel.textContent = t('label-start') || 'Start';
    const posSelect = document.createElement('select');
    posSelect.className = 'small-select';
    posSelect.dataset.role = 'start';
    letters.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l;
      opt.textContent = l;
      posSelect.appendChild(opt);
    });

    subRow.append(ringLabel, ringSelect, posLabel, posSelect);
    slot.appendChild(subRow);
  }

  return slot;
}

function rebuildRotorSlots(model) {
  rotorSlotsContainer.innerHTML = '';
  const isM4 = model === 'M4';
  const defaults = isM4 ? ['Beta', 'I', 'II', 'III'] : ['I', 'II', 'III'];

  defaults.forEach((name, i) => {
    const isExtra = isM4 && i === 0;
    rotorSlotsContainer.appendChild(buildRotorSlot(i, isExtra, name));
  });

  syncRotorOptions();

  reflectorSelect.innerHTML = '';
  const refs = isM4 ? REFLECTORS_M4 : REFLECTORS_ENIGMA_I;
  refs.forEach((r, i) => {
    const opt = document.createElement('option');
    opt.value = r;
    opt.textContent = REFLECTOR_LABELS[r] || r;
    // Enigma I: default UKW-B (index 1); M4: default Bruno dünn / B-thin (index 0)
    const defaultIdx = isM4 ? 0 : 1;
    if (i === defaultIdx) opt.selected = true;
    reflectorSelect.appendChild(opt);
  });
}

modelSelect.addEventListener('change', () => {
  rebuildRotorSlots(modelSelect.value);
  refreshCodebook();
  markSettingsDirty();
});
rebuildRotorSlots('Enigma I');

// ── Plugboard grid ─────────────────────────────────────────────────────────
const plugError    = document.getElementById('plug-error');
const plugResetBtn = document.getElementById('plug-reset-btn');
plugResetBtn.style.visibility = 'hidden';
plugResetBtn.addEventListener('click', () => { setPlugboardFromString(''); markSettingsDirty(); });
const plugPairs = [];
let   plugSelected = null;

function plugBtn(letter) {
  return document.querySelector(`.plug-btn[data-letter="${letter}"]`);
}

// Single source-of-truth for pair colours (CSS reads data-pair-idx but we
// also use these when rendering chips, so they stay in sync automatically)
const PLUG_COLORS = [
  '#e63946','#f77f00','#f5c000','#88c800','#20b860','#00a888',
  '#00c0d8','#1e88f0','#6468d0','#9030d0','#c838c0','#e01882','#f04868'
];

function plugRenderAll() {
  document.querySelectorAll('.plug-btn').forEach(btn => {
    btn.classList.remove('selected', 'paired');
    btn.removeAttribute('data-pair-idx');
    btn.style.background = '';
    btn.style.borderColor = '';
    btn.style.color = '';
    btn.title = '';
  });

  plugPairs.forEach(([a, b], idx) => {
    [a, b].forEach(letter => {
      const btn = plugBtn(letter);
      btn.classList.add('paired');
      btn.dataset.pairIdx = idx;
      btn.style.background = PLUG_COLORS[idx];
      btn.title = `${a} ↔ ${b}`;
    });
  });

  if (plugSelected) {
    const btn = plugBtn(plugSelected);
    btn.classList.remove('paired');
    btn.removeAttribute('data-pair-idx');
    btn.style.background = '';
    btn.classList.add('selected');
  }

  // Render chips
  const chipsEl = document.getElementById('plug-pairs');
  chipsEl.innerHTML = '';
  plugPairs.forEach(([a, b], idx) => {
    const chip = document.createElement('div');
    chip.className = 'plug-chip';
    chip.style.background = PLUG_COLORS[idx];
    chip.textContent = `${a}↔${b}`;
    const rm = document.createElement('button');
    rm.className = 'plug-chip-remove';
    rm.textContent = '✕';
    rm.title = `${a}↔${b}`;
    rm.addEventListener('click', () => { plugRemovePair(idx); });
    chip.appendChild(rm);
    chipsEl.appendChild(chip);
  });

  // Pair counter
  const counter = document.getElementById('plug-counter');
  if (counter) counter.textContent = `${plugPairs.length} / 13`;

  plugResetBtn.style.visibility = plugPairs.length > 0 ? 'visible' : 'hidden';

  plugError.textContent = '';
  refreshCodebook();
  markSettingsDirty();
}

function plugRemovePair(idx) {
  plugPairs.splice(idx, 1);
  plugRenderAll();
}

function getPlugboardString() {
  return plugPairs.map(([a, b]) => a + b).join(' ');
}

function setPlugboardFromString(str) {
  plugPairs.length = 0;
  plugSelected = null;
  if (str && str.trim()) {
    str.trim().toUpperCase().split(/\s+/).forEach(pair => {
      if (pair.length === 2) plugPairs.push([pair[0], pair[1]]);
    });
  }
  plugRenderAll();
}

document.querySelectorAll('.plug-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const letter = btn.dataset.letter;

    if (btn.classList.contains('paired')) {
      const idx = parseInt(btn.dataset.pairIdx, 10);
      plugPairs.splice(idx, 1);
      plugSelected = null;
      plugRenderAll();
      return;
    }

    if (plugSelected === letter) {
      plugSelected = null;
      plugRenderAll();
      return;
    }

    if (!plugSelected) {
      if (plugPairs.length >= 13) return;
      plugSelected = letter;
      plugRenderAll();
      return;
    }

    plugPairs.push([plugSelected, letter]);
    plugSelected = null;
    plugRenderAll();
  });
});

// ── Pending-changes indicator ──────────────────────────────────────────────
let _configuredByUser = false;  // true only after an explicit Apply click

function setStatusBadge(state) {
  const map = {
    unconfigured: ['status-not-configured', true],
    restored:     ['status-restored',       false],
    ready:        ['status-ready',          false],
    pending:      ['status-pending',        false],
    error:        ['status-error',          true],
  };
  const [key, inactive] = map[state] || map.unconfigured;
  statusBadge.textContent = t(key) || key;
  statusBadge.classList.toggle('inactive', inactive);
  statusBadge.classList.toggle('status-pending', state === 'pending');
}

function markSettingsDirty() {
  if (currentEnigma) {
    document.getElementById('apply-btn').classList.add('pending');
    setStatusBadge('pending');
  }
}

function clearSettingsDirty() {
  document.getElementById('apply-btn').classList.remove('pending');
  if (currentEnigma) {
    setStatusBadge(_configuredByUser ? 'ready' : 'restored');
  }
}

// ── Collect settings ───────────────────────────────────────────────────────
function collectSettings() {
  const model = modelSelect.value;
  const isM4 = model === 'M4';
  const slots = rotorSlotsContainer.querySelectorAll('.rotor-slot');

  const rotors = [];
  const ringSettings = [];
  const startPositions = [];

  slots.forEach((slot, i) => {
    const name = slot.querySelector('[data-role="rotor-name"]').value;
    rotors.push(name);
    if (isM4 && i === 0) {
      ringSettings.push('A');
      startPositions.push('A');
    } else {
      const ring  = slot.querySelector('[data-role="ring"]').value  || 'A';
      const start = slot.querySelector('[data-role="start"]').value || 'A';
      ringSettings.push(ring.toUpperCase());
      startPositions.push(start.toUpperCase());
    }
  });

  return {
    model,
    rotors,
    ringSettings,
    startPositions,
    reflector: reflectorSelect.value,
    plugboard: getPlugboardString()
  };
}

// ── Inline error helpers ───────────────────────────────────────────────────
function showInlineError(elementId, message) {
  const el = document.getElementById(elementId);
  if (el) { el.textContent = message; el.style.display = 'block'; }
}

function clearInlineError(elementId) {
  const el = document.getElementById(elementId);
  if (el) { el.textContent = ''; el.style.display = 'none'; }
}

function resolveError(errObj) {
  if (!errObj) return '';
  if (typeof errObj === 'string') return errObj;
  const tpl = t(errObj.key) || errObj.key;
  return errObj.arg ? tpl.replace('{arg}', errObj.arg) : tpl;
}

// ── Apply settings & create Enigma instance ────────────────────────────────
let currentEnigma = null;
let currentConfig = null;

const statusBadge = document.getElementById('status-badge');
const modelBadge  = document.getElementById('model-badge');

function applySettings(config, source) {
  const err = validatePlugboard(config.plugboard);
  if (err) {
    plugError.textContent = resolveError(err);
    return false;
  }
  plugError.textContent = '';

  try {
    currentEnigma = new Enigma(config);
    currentEnigma.saveCheckpoint(); // initialise checkpoint = startPositions
    currentConfig = config;
    window.currentEnigma = currentEnigma;
    window.currentConfig = currentConfig;
    updatePositionDisplay();
    _configuredByUser = (source === 'user');
    setStatusBadge(_configuredByUser ? 'ready' : 'restored');
    modelBadge.textContent  = config.model;
    modelBadge.style.display = '';
    document.getElementById('input-text').value  = '';
    document.getElementById('output-text').value = '';
    clearInlineError('encode-banner');
    updateUnconfiguredBanner();
    try { localStorage.setItem('enigma-config', exportConfig(config)); } catch(e) {}
    return true;
  } catch (e) {
    setStatusBadge('error');
    showInlineError('settings-error', (t('alert-config-error') || 'Config error: ') + e.message);
    return false;
  }
}

document.getElementById('apply-btn').addEventListener('click', () => {
  clearInlineError('settings-error');
  const ok = applySettings(collectSettings(), 'user');
  if (ok) {
    clearSettingsDirty();
    const btn = document.getElementById('apply-btn');
    btn.classList.add('applied');
    setTimeout(() => btn.classList.remove('applied'), 1500);
  }
});

// Enter key in settings tab triggers apply
document.getElementById('tab-settings').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    clearInlineError('settings-error');
    applySettings(collectSettings(), 'user');
  }
});

// ── Unconfigured banner on encode tab ──────────────────────────────────────
function updateUnconfiguredBanner() {
  const banner = document.getElementById('encode-banner');
  if (!banner) return;
  if (!currentEnigma) {
    banner.textContent = t('banner-not-configured') || 'Settings not applied yet — go to the Settings tab and click Apply.';
    banner.style.display = 'block';
  } else {
    banner.style.display = 'none';
  }
}

// ── Position display ───────────────────────────────────────────────────────
const positionDisplay = document.getElementById('position-display');

function updatePositionDisplay() {
  if (!currentEnigma) return;
  const positions = currentEnigma.getPositions();
  positionDisplay.innerHTML = '';
  positions.forEach((p, i) => {
    const box = document.createElement('div');
    box.className = 'pos-box';
    const lbl = document.createElement('span');
    lbl.className = 'pos-label';
    const isM4Extra = currentConfig.model === 'M4' && i === 0;
    // i18n'd label: "Zusatz" / "Extra" / etc., with rotor name below
    lbl.textContent = isM4Extra
      ? (t('rotor-pos-extra') || 'Extra')
      : ((t('rotor-pos-label') || 'R{n}').replace('{n}', i + 1));
    box.appendChild(lbl);
    // Rotor name sub-label
    const name = document.createElement('span');
    name.className = 'pos-name';
    name.textContent = currentConfig.rotors[i];
    box.appendChild(name);
    box.appendChild(document.createTextNode(p));
    positionDisplay.appendChild(box);
  });
}

// ── Lampboard ──────────────────────────────────────────────────────────────
let lampTimer = null;

function lightLamp(letter) {
  document.querySelectorAll('.lamp.lit').forEach(el => el.classList.remove('lit'));
  if (lampTimer) clearTimeout(lampTimer);
  if (!letter) return;
  const el = document.getElementById('lamp-' + letter);
  if (el) {
    el.classList.add('lit');
    lampTimer = setTimeout(() => el.classList.remove('lit'), 350);
  }
}

// ── Encode area ────────────────────────────────────────────────────────────
function toGroups(text) {
  return text.match(/.{1,5}/g)?.join(' ') ?? '';
}

const inputText  = document.getElementById('input-text');
const outputText = document.getElementById('output-text');

inputText.addEventListener('input', () => {
  if (!currentEnigma) {
    showInlineError('encode-banner', t('banner-not-configured') || 'Settings not applied yet — go to the Settings tab and click Apply.');
    inputText.value = '';
    return;
  }

  const prevLength = outputText.value.replace(/ /g, '').length;

  const raw = inputText.value.toUpperCase().replace(/[^A-Z]/g, '');
  inputText.value = toGroups(raw);
  inputText.selectionStart = inputText.selectionEnd = inputText.value.length;

  currentEnigma.resetToCheckpoint();
  const encoded = raw.split('').map(c => currentEnigma.encodeChar(c)).join('');
  outputText.value = toGroups(encoded);
  updatePositionDisplay();

  if (raw.length > prevLength) {
    lightLamp(encoded[encoded.length - 1]);
  } else {
    lightLamp(null);
  }

  // Message length warning at 150+ characters
  const warning = document.getElementById('msg-length-warning');
  if (warning) {
    if (raw.length >= 150) {
      const tpl = t('msg-length-warning') || '⚠ {n} characters — keep messages short.';
      warning.textContent = tpl.replace('{n}', raw.length);
      warning.style.display = '';
    } else {
      warning.style.display = 'none';
    }
  }
});

// Reset: go back to configured start positions, clear textarea
document.getElementById('reset-rotors-btn').addEventListener('click', () => {
  if (!currentEnigma) return;
  currentEnigma.reset();
  currentEnigma.saveCheckpoint(); // checkpoint = startPositions
  inputText.value  = '';
  outputText.value = '';
  lightLamp(null);
  updatePositionDisplay();
  const w = document.getElementById('msg-length-warning'); if (w) w.style.display = 'none';
});

// Clear: freeze the current live position as the new checkpoint, wipe textarea
// (subsequent typing continues from where the machine left off)
document.getElementById('clear-btn').addEventListener('click', () => {
  if (!currentEnigma) return;
  // Sync live position to end of current input before saving
  currentEnigma.resetToCheckpoint();
  const raw = inputText.value.toUpperCase().replace(/[^A-Z]/g, '');
  raw.split('').forEach(c => currentEnigma.encodeChar(c));
  currentEnigma.saveCheckpoint();
  inputText.value  = '';
  outputText.value = '';
  lightLamp(null);
  updatePositionDisplay();
  const w = document.getElementById('msg-length-warning'); if (w) w.style.display = 'none';
});

// ── Copy output button ─────────────────────────────────────────────────────
document.getElementById('copy-btn').addEventListener('click', () => {
  const text = outputText.value;
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('copy-btn');
    btn.classList.add('copied');
    btn.title = t('copied-tooltip') || 'Copied!';
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.title = t('copy-tooltip') || 'Copy output';
    }, 1500);
  });
});

// ── Export / Import ────────────────────────────────────────────────────────
const codebookArea = document.getElementById('codebook-area');

function refreshCodebook() {
  codebookArea.value = exportConfig(collectSettings());
}

reflectorSelect.addEventListener('change', () => { refreshCodebook(); markSettingsDirty(); });
rotorSlotsContainer.addEventListener('change', () => { refreshCodebook(); markSettingsDirty(); });
refreshCodebook();

document.getElementById('export-btn').addEventListener('click', () => {
  navigator.clipboard.writeText(codebookArea.value).catch(() => {
    codebookArea.select();
    try { document.execCommand('copy'); } catch(e) {}
  });
  const btn = document.getElementById('export-btn');
  const orig = btn.innerHTML;
  btn.textContent = t('copied-tooltip') || 'Copied!';
  setTimeout(() => { btn.innerHTML = orig; }, 1500);
});

document.getElementById('import-btn').addEventListener('click', () => {
  const json = codebookArea.value.trim();
  if (!json) {
    showInlineError('import-error', t('alert-no-key') || 'No key pasted.');
    return;
  }
  clearInlineError('import-error');
  try {
    const config = importConfig(json);
    // Basic schema check
    if (!config.rotors || !config.reflector || !config.model) {
      throw new Error(t('alert-bad-key-schema') || 'Missing required fields');
    }
    loadConfigIntoUI(config);
    applySettings(config, 'user');
    clearSettingsDirty();
  } catch(e) {
    showInlineError('import-error', (t('alert-bad-key') || 'Invalid key: ') + e.message);
  }
});

function loadConfigIntoUI(config) {
  modelSelect.value = config.model || 'Enigma I';
  rebuildRotorSlots(modelSelect.value);

  const slots = rotorSlotsContainer.querySelectorAll('.rotor-slot');
  const isM4  = config.model === 'M4';

  slots.forEach((slot, i) => {
    const nameSelect = slot.querySelector('[data-role="rotor-name"]');
    if (config.rotors && config.rotors[i]) nameSelect.value = config.rotors[i];
    if (!(isM4 && i === 0)) {
      const ringEl  = slot.querySelector('[data-role="ring"]');
      const startEl = slot.querySelector('[data-role="start"]');
      if (config.ringSettings  && config.ringSettings[i])  ringEl.value  = config.ringSettings[i];
      if (config.startPositions && config.startPositions[i]) startEl.value = config.startPositions[i];
    }
  });

  if (config.reflector) reflectorSelect.value = config.reflector;
  if (config.plugboard !== undefined) setPlugboardFromString(config.plugboard);
}

// ── Randomize ─────────────────────────────────────────────────────────────
function randomLetter() {
  return String.fromCharCode(65 + Math.floor(Math.random() * 26));
}

document.getElementById('randomize-btn').addEventListener('click', () => {
  const isM4 = modelSelect.value === 'M4';

  // Random rotors (no duplicates in standard slots)
  const pool = [...ROTOR_NAMES_STANDARD];
  const slotCount = isM4 ? 3 : 3; // standard slots only
  const chosen = [];
  for (let i = 0; i < slotCount; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }

  // Apply to UI slots (skip extra wheel for M4 — leave it as-is)
  const slots = rotorSlotsContainer.querySelectorAll('.rotor-slot');
  slots.forEach((slot, i) => {
    if (isM4 && i === 0) return; // extra wheel stays
    const nameEl  = slot.querySelector('[data-role="rotor-name"]');
    const ringEl  = slot.querySelector('[data-role="ring"]');
    const startEl = slot.querySelector('[data-role="start"]');
    nameEl.value  = chosen[isM4 ? i - 1 : i];
    ringEl.value  = randomLetter();
    startEl.value = randomLetter();
  });
  syncRotorOptions();

  // Random reflector from whatever is currently shown
  const refOptions = [...reflectorSelect.options];
  reflectorSelect.value = refOptions[Math.floor(Math.random() * refOptions.length)].value;

  // Random plugboard: always 10 pairs (standard historical practice)
  const numPairs = 10;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  // Fisher-Yates shuffle
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  const newPairs = [];
  for (let i = 0; i < numPairs * 2; i += 2) {
    newPairs.push([letters[i], letters[i + 1]]);
  }
  plugPairs.length = 0;
  plugSelected = null;
  newPairs.forEach(p => plugPairs.push(p));
  plugRenderAll();

  refreshCodebook();
  markSettingsDirty();
});

// ── Educational section toggles ───────────────────────────────────────────
document.querySelectorAll('.edu-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const content = document.getElementById(btn.dataset.target);
    const isOpen  = content.classList.toggle('open');
    const label   = (btn.dataset.i18n && window._i18n && window._i18n(btn.dataset.i18n)) || 'Help';
    btn.textContent = (isOpen ? '▲ ' : '▼ ') + label;
  });
});

// ── Text preparation panel ────────────────────────────────────────────────
(function () {
  const prepInput   = document.getElementById('prep-input');
  const btnPunct    = document.getElementById('prep-punct');
  const btnNumX     = document.getElementById('prep-numx');
  const btnChCk     = document.getElementById('prep-chck');
  const btnAll      = document.getElementById('prep-all');
  const btnUmlauts   = document.getElementById('prep-umlauts');
  const btnSend      = document.getElementById('prep-send');
  const btnPreview   = document.getElementById('prep-preview');
  const previewOut   = document.getElementById('prep-preview-out');
  const prepBody     = document.getElementById('prep-body');

  // Digit names — historically operators wrote each digit as its own word
  const DIGIT_WORDS = ['NULL','EINS','ZWEI','DREI','VIER','FUENF','SECHS','SIEBEN','ACHT','NEUN'];

  function digitToWord(d) {
    return DIGIT_WORDS[+d];
  }

  function applyPunctuation(text) {
    return text.replace(/[.,;:!?'"()\-–—\/\\]/g, 'X');
  }

  function applyNumbersX(text) {
    // Historically correct: each digit spelled out individually, each word suffixed with X.
    // Time patterns handled first so the colon separator becomes UHR:
    //   18:00 → EINSX AQTX UHRX NULLX NULLX  (CH→Q applied after)
    // Plain digit runs: each digit → WORD + X
    //   42 → VIERX ZWEIX
    text = text.replace(/\b(\d{1,2}):(\d{2})(\s*[Uu]hr)?\b/g, (_, h, m) => {
      const hWords = h.split('').map(d => digitToWord(d) + 'X').join(' ');
      const mWords = m.split('').map(d => digitToWord(d) + 'X').join(' ');
      return hWords + ' UHRX ' + mWords;
    });
    text = text.replace(/\d+/g, num =>
      num.split('').map(d => digitToWord(d) + 'X').join(' ')
    );
    return text;
  }

  function applyChCk(text) {
    return text
      .replace(/[Cc][Hh]/g, 'Q')
      .replace(/[Cc][Kk]/g, 'Q');
  }

  function applyUmlauts(text) {
    // Two-letter expansions must run before NFKD normalization
    text = text
      .replace(/Ä/g, 'AE').replace(/ä/g, 'ae')
      .replace(/Ö/g, 'OE').replace(/ö/g, 'oe')
      .replace(/Ü/g, 'UE').replace(/ü/g, 'ue')
      .replace(/Å/g, 'AA').replace(/å/g, 'aa')
      .replace(/Æ/g, 'AE').replace(/æ/g, 'ae')
      .replace(/Ø/g, 'OE').replace(/ø/g, 'oe')
      .replace(/Œ/g, 'OE').replace(/œ/g, 'oe')
      .replace(/ß/g, 'ss')
      // Characters NFKD cannot decompose — map explicitly
      .replace(/Ł/g, 'L').replace(/ł/g, 'l')
      .replace(/Ð/g, 'D').replace(/ð/g, 'd')
      .replace(/Þ/g, 'TH').replace(/þ/g, 'th');
    // Decompose remaining diacritics (é→e+´, ñ→n+˜ etc.) then strip combining marks
    text = text.normalize('NFKD').replace(/[̀-ͯ]/g, '');
    return text;
  }

  function applyAll(text) {
    text = applyUmlauts(text);
    text = applyNumbersX(text);
    text = applyPunctuation(text);
    text = applyChCk(text);
    return text;
  }

  btnPunct.addEventListener('click', () => {
    prepInput.value = applyPunctuation(prepInput.value);
  });

  btnNumX.addEventListener('click', () => {
    prepInput.value = applyNumbersX(prepInput.value);
  });

  btnChCk.addEventListener('click', () => {
    prepInput.value = applyChCk(prepInput.value);
  });

  btnUmlauts.addEventListener('click', () => {
    prepInput.value = applyUmlauts(prepInput.value);
  });

  btnAll.addEventListener('click', () => {
    prepInput.value = applyAll(prepInput.value);
  });

  prepInput.addEventListener('input', () => { previewOut.style.display = 'none'; });

  btnPreview.addEventListener('click', () => {
    const raw = prepInput.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!raw) { previewOut.style.display = 'none'; return; }
    previewOut.textContent = raw.match(/.{1,5}/g).join(' ');
    previewOut.style.display = '';
  });

  btnSend.addEventListener('click', () => {
    const raw = prepInput.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!raw) return;
    // Switch to the Verschlüsseln tab
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    const encodeBtn = document.querySelector('[data-tab="tab-encode"]');
    if (encodeBtn) encodeBtn.classList.add('active');
    const encodePanel = document.getElementById('tab-encode');
    if (encodePanel) { encodePanel.classList.add('active'); updateUnconfiguredBanner(); }
    const inputEl = document.getElementById('input-text');
    inputEl.value = raw;
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  const btnSendFunk = document.getElementById('prep-send-funk');
  if (btnSendFunk) {
    btnSendFunk.addEventListener('click', () => {
      const raw = prepInput.value.toUpperCase().replace(/[^A-Z]/g, '');
      if (!raw) return;
      if (window.funkReceivePlaintext) window.funkReceivePlaintext(raw);
    });
  }
})();

// ── Codebook hint ─────────────────────────────────────────────────────────
// Re-apply the auto-update hint text whenever language changes
function applyCodebookHint() {
  const hint = document.getElementById('codebook-hint');
  if (hint) hint.textContent = t('codebook-hint') || 'Auto-updated — paste a received key here to import it.';
}
// Called from i18n.js after language load via window._onLangLoad hook
window._onLangLoad = () => {
  applyCodebookHint();
  updateUnconfiguredBanner();
  analyseUpdateBanner();
  if (window.funkUpdateBanner) window.funkUpdateBanner();
};

// ── Default state ──────────────────────────────────────────────────────────
setStatusBadge('unconfigured');
modelBadge.style.display = 'none';

// ── Restore last session from localStorage ────────────────────────────────
(function restoreSession() {
  try {
    const saved = localStorage.getItem('enigma-config');
    if (!saved) return;
    const config = importConfig(saved);
    if (!config.rotors || !config.reflector || !config.model) return;
    loadConfigIntoUI(config);
    applySettings(config, 'restore');
    clearSettingsDirty();
  } catch(e) {
    // Silently ignore corrupt saved state
    try { localStorage.removeItem('enigma-config'); } catch(e2) {}
  }
})();

// ════════════════════════════════════════════════════════════════════════════
// ── Analyse tab ─────────────────────────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // ── State ────────────────────────────────────────────────────────────────
  let analyseEnigma  = null;   // own clone, independent of main machine
  let analyseOutput  = '';     // accumulated ciphertext
  let analyseSteps   = [];     // pre-parsed letters from message-mode input
  let analyseIdx     = 0;      // current step index (message mode)
  let analyseRunTimer = null;  // interval handle for Run mode

  // ── DOM refs ─────────────────────────────────────────────────────────────
  const aBanner      = document.getElementById('analyse-banner');
  const aKeyZone     = document.getElementById('analyse-keyboard-zone');
  const aMsgZone     = document.getElementById('analyse-message-zone');
  const aInput       = document.getElementById('analyse-input');
  const aOutputArea  = document.getElementById('analyse-output');
  const aLastPair    = document.getElementById('analyse-last-pair');
  const aRotorStrip  = document.getElementById('analyse-rotor-strip');
  const aDiagram     = document.getElementById('analyse-diagram');
  const aCounter     = document.getElementById('analyse-counter');
  const modeKeyBtn   = document.getElementById('mode-keyboard');
  const modeMsgBtn   = document.getElementById('mode-message');
  const stepBtn      = document.getElementById('analyse-step-btn');
  const runBtn       = document.getElementById('analyse-run-btn');
  const resetBtn     = document.getElementById('analyse-reset-btn');

  let keyboardMode = true;

  // ── Banner ────────────────────────────────────────────────────────────────
  function analyseUpdateBanner() {
    if (!aBanner) return;
    if (!currentEnigma) {
      aBanner.textContent = t('banner-not-configured');
      aBanner.style.display = 'block';
    } else {
      aBanner.style.display = 'none';
    }
  }
  window.analyseUpdateBanner = analyseUpdateBanner;

  // ── Called when user switches to Analyse tab ──────────────────────────────
  function analyseTabFocus() {
    analyseUpdateBanner();
    // Re-clone the current machine at its *start positions* each time we enter
    if (currentEnigma && currentConfig) {
      analyseReset();
    }
    if (keyboardMode) aKeyZone.focus();
  }
  window.analyseTabFocus = analyseTabFocus;

  // ── Clone helper ──────────────────────────────────────────────────────────
  function cloneEnigma() {
    if (!currentConfig) return null;
    return new Enigma(currentConfig);
  }

  // ── Reset ─────────────────────────────────────────────────────────────────
  function analyseReset() {
    if (analyseRunTimer) { clearInterval(analyseRunTimer); analyseRunTimer = null; runBtn.textContent = t('analyse-run') || '▶▶ Run'; }
    analyseEnigma = cloneEnigma();
    analyseOutput = '';
    analyseSteps  = [];
    analyseIdx    = 0;
    aOutputArea.value = '';
    aLastPair.innerHTML = '';
    aCounter.textContent = '0 / 0';
    renderRotorStrip(null);
    renderDiagram(null);
    if (keyboardMode) {
      aKeyZone.querySelector('.analyse-key-prompt').textContent = t('analyse-key-prompt') || 'Type a letter (A–Z) …';
    }
  }

  // ── Mode toggle ────────────────────────────────────────────────────────────
  modeKeyBtn.addEventListener('click', () => {
    keyboardMode = true;
    modeKeyBtn.classList.add('active');
    modeMsgBtn.classList.remove('active');
    aKeyZone.style.display = '';
    aMsgZone.style.display = 'none';
    analyseReset();
    aKeyZone.focus();
  });

  modeMsgBtn.addEventListener('click', () => {
    keyboardMode = false;
    modeMsgBtn.classList.add('active');
    modeKeyBtn.classList.remove('active');
    aMsgZone.style.display = '';
    aKeyZone.style.display = 'none';
    analyseReset();
  });

  // ── Keyboard capture ───────────────────────────────────────────────────────
  aKeyZone.setAttribute('tabindex', '0');
  aKeyZone.addEventListener('focus', () => aKeyZone.classList.add('focused'));
  aKeyZone.addEventListener('blur',  () => aKeyZone.classList.remove('focused'));

  aKeyZone.addEventListener('keydown', e => {
    if (!currentEnigma) return;
    if (/^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      if (!analyseEnigma) analyseEnigma = cloneEnigma();
      processLetter(e.key.toUpperCase());
    }
  });

  // Make the keyboard zone also respond to clicks (re-focus)
  aKeyZone.addEventListener('click', () => aKeyZone.focus());

  // ── Message mode controls ──────────────────────────────────────────────────
  aInput.addEventListener('input', () => {
    if (analyseRunTimer) { clearInterval(analyseRunTimer); analyseRunTimer = null; runBtn.textContent = t('analyse-run') || '▶▶ Run'; }
    const raw = aInput.value.toUpperCase().replace(/[^A-Z]/g, '');
    analyseSteps = raw.split('');
    // Reset machine and clear output when input text changes
    analyseEnigma = cloneEnigma();
    analyseOutput = '';
    analyseIdx    = 0;
    aOutputArea.value = '';
    aLastPair.innerHTML = '';
    renderRotorStrip(null);
    renderDiagram(null);
    aCounter.textContent = '0 / ' + analyseSteps.length;
  });

  stepBtn.addEventListener('click', () => {
    if (!currentEnigma) return;
    if (!analyseEnigma) analyseEnigma = cloneEnigma();
    if (analyseIdx >= analyseSteps.length) return;
    processLetter(analyseSteps[analyseIdx]);
  });

  runBtn.addEventListener('click', () => {
    if (!currentEnigma) return;
    if (analyseRunTimer) {
      clearInterval(analyseRunTimer);
      analyseRunTimer = null;
      runBtn.textContent = t('analyse-run') || '▶▶ Run';
      return;
    }
    if (!analyseEnigma) analyseEnigma = cloneEnigma();
    runBtn.textContent = '⏸ Pause';
    analyseRunTimer = setInterval(() => {
      if (analyseIdx >= analyseSteps.length) {
        clearInterval(analyseRunTimer);
        analyseRunTimer = null;
        runBtn.textContent = t('analyse-run') || '▶▶ Run';
        return;
      }
      processLetter(analyseSteps[analyseIdx]);
    }, 420);
  });

  resetBtn.addEventListener('click', () => {
    if (!currentEnigma) return;
    aInput.value = '';
    analyseSteps = [];
    analyseReset();
  });

  // ── Core step: encode one letter and update all visuals ───────────────────
  function processLetter(letter) {
    if (!analyseEnigma) return;
    const trace = analyseEnigma.encodeCharTrace(letter);
    if (!trace) return;
    analyseIdx++;
    analyseOutput += trace.output;
    // Update output textarea (grouped)
    aOutputArea.value = toGroups(analyseOutput);
    // Last pair chip
    renderLastPair(trace.input, trace.output);
    // Rotor strip
    renderRotorStrip(trace);
    // Diagram
    renderDiagram(trace);
    // Message-mode counter
    if (!keyboardMode) aCounter.textContent = analyseIdx + ' / ' + analyseSteps.length;
  }

  // ── Last-pair chip ─────────────────────────────────────────────────────────
  function renderLastPair(inp, out) {
    aLastPair.innerHTML = '';
    const chip = document.createElement('span');
    chip.className = 'alp-chip';
    chip.innerHTML =
      '<span class="alp-in">' + inp + '</span>' +
      '<span class="alp-arr"> \u2192 </span>' +
      '<span class="alp-out">' + out + '</span>';
    aLastPair.appendChild(chip);
  }

  // ── Rotor strip ────────────────────────────────────────────────────────────
  function renderRotorStrip(trace) {
    aRotorStrip.innerHTML = '';
    if (!analyseEnigma && !trace) {
      const placeholder = document.createElement('span');
      placeholder.style.cssText = 'color:var(--muted);font-size:0.85rem;';
      placeholder.textContent = '–';
      aRotorStrip.appendChild(placeholder);
      return;
    }

    const positions  = trace ? trace.posAfter  : analyseEnigma.getPositions();
    const names      = trace ? trace.rotorNames : currentConfig.rotors;
    const steppedSet = new Set(trace ? trace.stepped : []);
    const isM4       = currentConfig && currentConfig.model === 'M4';

    positions.forEach((pos, i) => {
      const box = document.createElement('div');
      box.className = 'analyse-rotor-box' + (steppedSet.has(i) ? ' stepped' : '');

      const lbl = document.createElement('span');
      lbl.className = 'arb-label';
      lbl.textContent = (isM4 && i === 0)
        ? (t('rotor-pos-extra') || 'Extra')
        : ((t('rotor-pos-label') || 'R{n}').replace('{n}', i + 1));

      const name = document.createElement('span');
      name.className = 'arb-name';
      name.textContent = names[i];

      const posSpan = document.createElement('span');
      posSpan.className = 'arb-pos';
      posSpan.textContent = pos;

      box.append(lbl, name, posSpan);
      aRotorStrip.appendChild(box);
    });
  }

  // ── SVG U-shape diagram ────────────────────────────────────────────────────
  const NODE_W  = 88;
  const NODE_H  = 68;
  const GAP_X   = 18;
  const ROW_GAP = 52;
  const PAD     = 16;

  function renderDiagram(trace) {
    aDiagram.innerHTML = '';
    if (!trace) {
      const ph = document.createElement('div');
      ph.className = 'analyse-diagram-placeholder';
      ph.textContent = t('analyse-placeholder') || 'Type a letter to see the signal path.';
      aDiagram.appendChild(ph);
      return;
    }

    const topNodes = [];
    const botNodes = [];

    const stagePlugIn = trace.stages.find(s => s.id === 'plug-in');
    topNodes.push({ type: 'plug', label: t('sig-plug-in') || 'Plugboard (in)', sub: '', io: stagePlugIn, row: 'fwd' });

    const fwdRotors = trace.stages.filter(s => s.id.startsWith('r-fwd-'));
    fwdRotors.forEach(s => {
      topNodes.push({ type: 'rotor', label: s.name, sub: s.pos, io: s, row: 'fwd' });
    });

    const stageRefl = trace.stages.find(s => s.id === 'reflector');
    topNodes.push({ type: 'refl', label: t('sig-reflector') || 'Reflector', sub: trace.reflectorName, io: stageRefl, row: 'refl' });

    // Bottom row: signal travels right→left after the U-turn.
    // Mirror the top row: plug-out at col 0, then rotors reversed so each rotor's
    // fwd (top) and bwd (bottom) nodes share the same column. r-bwd-0 (leftmost rotor
    // backward, first after reflector) lands at col N-1, directly below r-fwd-0.
    const stagePlugOut = trace.stages.find(s => s.id === 'plug-out');
    botNodes.push({ type: 'plug', label: t('sig-plug-out') || 'Plugboard (out)', sub: '', io: stagePlugOut, row: 'bwd' });

    const bwdRotors = trace.stages.filter(s => s.id.startsWith('r-bwd-'));
    bwdRotors.slice().reverse().forEach(s => {
      botNodes.push({ type: 'rotor', label: s.name, sub: s.pos, io: s, row: 'bwd' });
    });

    const totalCols = topNodes.length;
    const svgW = PAD * 2 + totalCols * NODE_W + (totalCols - 1) * GAP_X;
    const svgH = PAD * 2 + NODE_H * 2 + ROW_GAP + 20;

    const wrap = document.createElement('div');
    wrap.className = 'analyse-svg-wrap';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

    const topY  = PAD;
    const botY  = PAD + NODE_H + ROW_GAP;
    const reflY = (topY + botY) / 2;   // reflector centred between the two rows

    function nodeX(colIdx) {
      return PAD + colIdx * (NODE_W + GAP_X);
    }

    const arrowGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    arrowGroup.setAttribute('fill', 'none');
    arrowGroup.setAttribute('stroke-width', '1.5');

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    ['fwd', 'bwd', 'refl'].forEach(kind => {
      const color = kind === 'bwd' ? '#00c0d8' : kind === 'refl' ? '#e94560' : '#f5a623';
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', 'arrow-' + kind);
      marker.setAttribute('markerWidth', '7');
      marker.setAttribute('markerHeight', '7');
      marker.setAttribute('refX', '6');
      marker.setAttribute('refY', '3.5');
      marker.setAttribute('orient', 'auto');
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', '0 0, 7 3.5, 0 7');
      poly.setAttribute('fill', color);
      marker.appendChild(poly);
      defs.appendChild(marker);
    });
    svg.appendChild(defs);

    function hArrow(x1, x2, y, kind) {
      const color = kind === 'bwd' ? '#00c0d8' : kind === 'refl' ? '#e94560' : '#f5a623';
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1); line.setAttribute('y1', y);
      line.setAttribute('x2', x2); line.setAttribute('y2', y);
      line.setAttribute('stroke', color);
      line.setAttribute('marker-end', 'url(#arrow-' + kind + ')');
      arrowGroup.appendChild(line);
    }

    // Top-row arrows (fwd): left\u2192right between non-reflector nodes
    const topRowNodes = topNodes.slice(0, -1); // exclude reflector
    for (let i = 0; i < topRowNodes.length - 1; i++) {
      hArrow(nodeX(i) + NODE_W, nodeX(i + 1) - 2, topY + NODE_H / 2, 'fwd');
    }
    // Connections to/from the reflector \u2014 two rounded L-shaped bezier curves.
    const lastTopCol  = topRowNodes.length - 1;
    const reflCol     = topNodes.length - 1;
    const reflX       = nodeX(reflCol);
    const reflCX      = reflX + NODE_W / 2;
    const lastTopRX   = nodeX(lastTopCol) + NODE_W;  // right edge of last top node
    const lastTopCY   = topY + NODE_H / 2;            // vertical centre of top row
    const reflTopCX   = reflCX;                        // reflector top-centre x
    const reflTopY    = reflY;                         // reflector top edge
    const botLastCol  = botNodes.length - 1;           // r-bwd-0 column
    const botLastRX   = nodeX(botLastCol) + NODE_W;   // right edge of last bottom node
    const botLastCY   = botY + NODE_H / 2;             // vertical centre of bottom row
    const reflBotCX   = reflCX;                        // reflector bottom-centre x
    const reflBotY    = reflY + NODE_H;                // reflector bottom edge

    // Curve 1 (amber): right of last top-row node \u2192 top-centre of reflector
    // Exits horizontally right, curves down into the reflector top.
    {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const bx = reflTopCX;  // control point bends at reflector x
      p.setAttribute('d',
        `M ${lastTopRX} ${lastTopCY} C ${bx} ${lastTopCY}, ${bx} ${reflTopY}, ${reflTopCX} ${reflTopY + 2}`
      );
      p.setAttribute('stroke', '#f5a623');
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke-width', '1.5');
      p.setAttribute('marker-end', 'url(#arrow-fwd)');
      arrowGroup.appendChild(p);
    }

    // Curve 2 (red): bottom-centre of reflector \u2192 right of last bottom-row node
    // Exits downward, curves left to enter the right edge of the bottom row.
    {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const bx = reflBotCX;  // control point bends at reflector x
      p.setAttribute('d',
        `M ${reflBotCX} ${reflBotY - 2} C ${bx} ${botLastCY}, ${bx} ${botLastCY}, ${botLastRX + 2} ${botLastCY}`
      );
      p.setAttribute('stroke', '#e94560');
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke-width', '1.5');
      p.setAttribute('marker-end', 'url(#arrow-refl)');
      arrowGroup.appendChild(p);
    }

    // Bottom-row arrows (bwd): right\u2192left
    for (let i = botNodes.length - 1; i > 0; i--) {
      hArrow(nodeX(i), nodeX(i - 1) + NODE_W + 2, botY + NODE_H / 2, 'bwd');
    }

    svg.appendChild(arrowGroup);

    function makeNode(nx, ny, nodeData) {
      const fo = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject');
      fo.setAttribute('x', nx); fo.setAttribute('y', ny);
      fo.setAttribute('width', NODE_W); fo.setAttribute('height', NODE_H);

      const body = document.createElement('div');
      const rowClass = nodeData.row === 'refl' ? 'refl' : nodeData.row === 'bwd' ? 'bwd' : 'fwd';
      body.className = 'sig-node ' + (nodeData.type === 'plug' ? 'plug' : rowClass);

      const title = document.createElement('div');
      title.className = 'sn-title';
      title.textContent = nodeData.label;

      const sub = document.createElement('div');
      sub.className = 'sn-sub';
      sub.textContent = nodeData.sub || '';

      const letters = document.createElement('div');
      letters.className = 'sn-letters';

      // Bottom-row (bwd) nodes show reversed: out \u2190 in
      const isBwd = nodeData.row === 'bwd';
      const leftText  = isBwd ? nodeData.io.out : nodeData.io.in;
      const rightText = isBwd ? nodeData.io.in  : nodeData.io.out;
      const arrowChar = isBwd ? '\u2190' : '\u2192';   // \u2190 for bwd, \u2192 for fwd/refl

      const leftSpan  = document.createElement('span');
      leftSpan.className  = isBwd ? 'sn-out' : 'sn-in';
      leftSpan.textContent = leftText;
      const arrSpan = document.createElement('span');
      arrSpan.className = 'sn-arr';
      arrSpan.textContent = arrowChar;
      const rightSpan = document.createElement('span');
      rightSpan.className  = isBwd ? 'sn-in' : 'sn-out';
      rightSpan.textContent = rightText;

      letters.append(leftSpan, arrSpan, rightSpan);
      body.append(title, sub, letters);
      fo.appendChild(body);
      return fo;
    }

    // Top row excludes reflector (rendered separately at reflY)
    topRowNodes.forEach((nd, i) => svg.appendChild(makeNode(nodeX(i), topY, nd)));
    // Reflector centred between rows
    svg.appendChild(makeNode(nodeX(reflCol), reflY, topNodes[topNodes.length - 1]));
    // Bottom row
    botNodes.forEach((nd, i) => svg.appendChild(makeNode(nodeX(i), botY, nd)));

    wrap.appendChild(svg);
    aDiagram.appendChild(wrap);
  }

  window.analyseUpdateBanner = analyseUpdateBanner;
  window.analyseTabFocus     = analyseTabFocus;

})();
