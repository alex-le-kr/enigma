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
  });
});

// ── Model switching ────────────────────────────────────────────────────────
const modelSelect = document.getElementById('model-select');
const rotorSlotsContainer = document.getElementById('rotor-slots');
const reflectorSelect = document.getElementById('reflector-select');

const ROTOR_NAMES_STANDARD = ['I', 'II', 'III', 'IV', 'V'];
const ROTOR_NAMES_EXTRA    = ['Beta', 'Gamma'];
const REFLECTORS_ENIGMA_I  = ['A', 'B', 'C'];
const REFLECTORS_M4        = ['B-thin', 'C-thin'];

function syncRotorOptions() {
  // Collect all currently selected standard rotor names
  const selects = [...rotorSlotsContainer.querySelectorAll('[data-role="rotor-name"]')]
    .filter(s => ROTOR_NAMES_STANDARD.includes(s.value)); // exclude extra wheels
  const chosen = new Set(selects.map(s => s.value));

  selects.forEach(sel => {
    [...sel.options].forEach(opt => {
      // Disable options chosen by another slot; keep the current slot's own selection enabled
      opt.disabled = chosen.has(opt.value) && opt.value !== sel.value;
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
  label.textContent = (t(slotKey) || (isExtra ? 'Walze {n} (Zusatz)' : 'Walze {n}')).replace('{n}', index + 1);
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
  nameSelect.addEventListener('change', syncRotorOptions);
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
    ringSelect.title = 'Ringstellung (A–Z): Versetzt die innere Verdrahtung relativ zur Außenbeschriftung';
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
    posSelect.title = 'Grundstellung (A–Z): Startposition der Walze zu Beginn der Nachricht';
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

  // Reflector options
  reflectorSelect.innerHTML = '';
  const refs = isM4 ? REFLECTORS_M4 : REFLECTORS_ENIGMA_I;
  refs.forEach((r, i) => {
    const opt = document.createElement('option');
    opt.value = r;
    opt.textContent = r;
    if (i === 1) opt.selected = true; // default to B or B-thin
    reflectorSelect.appendChild(opt);
  });
}

modelSelect.addEventListener('change', () => rebuildRotorSlots(modelSelect.value));
rebuildRotorSlots('Enigma I'); // initial build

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
      const ring = slot.querySelector('[data-role="ring"]').value || 'A';
      const start = slot.querySelector('[data-role="start"]').value || 'A';
      ringSettings.push(ring.toUpperCase());
      startPositions.push(start.toUpperCase());
    }
  });

  const reflector = reflectorSelect.value;
  const plugboard = document.getElementById('plugboard-input').value;

  return { model, rotors, ringSettings, startPositions, reflector, plugboard };
}

// ── Apply settings & create Enigma instance ────────────────────────────────
let currentEnigma = null;
let currentConfig = null;

const statusBadge = document.getElementById('status-badge');
const modelBadge  = document.getElementById('model-badge');
const plugError   = document.getElementById('plug-error');

function applySettings(config) {
  const err = validatePlugboard(config.plugboard);
  if (err) {
    plugError.textContent = err;
    return false;
  }
  plugError.textContent = '';

  try {
    currentEnigma = new Enigma(config);
    currentConfig = config;
    updatePositionDisplay();
    statusBadge.textContent = t('status-ready') || 'Bereit';
    statusBadge.classList.remove('inactive');
    modelBadge.textContent = config.model;
    // Clear encode area
    document.getElementById('input-text').value = '';
    document.getElementById('output-text').value = '';
    return true;
  } catch (e) {
    statusBadge.textContent = t('status-error') || 'Fehler';
    statusBadge.classList.add('inactive');
    alert((t('alert-config-error') || 'Konfigurationsfehler: ') + e.message);
    return false;
  }
}

document.getElementById('apply-btn').addEventListener('click', () => {
  applySettings(collectSettings());
});

// ── Position display ───────────────────────────────────────────────────────
const positionDisplay = document.getElementById('position-display');

function updatePositionDisplay() {
  if (!currentEnigma) return;
  const positions = currentEnigma.getPositions();
  positionDisplay.innerHTML = '';
  const n = positions.length;
  positions.forEach((p, i) => {
    const box = document.createElement('div');
    box.className = 'pos-box';
    const lbl = document.createElement('span');
    lbl.className = 'pos-label';
    const isM4Extra = currentConfig.model === 'M4' && i === 0;
    lbl.textContent = isM4Extra ? 'Zusatz' : `W${i + 1}`;
    box.appendChild(lbl);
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
    lampTimer = setTimeout(() => el.classList.remove('lit'), 600);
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
    alert(t('alert-no-config') || 'Bitte erst Einstellungen übernehmen.');
    inputText.value = '';
    return;
  }

  const prevLength = outputText.value.replace(/ /g, '').length;

  const raw = inputText.value.toUpperCase().replace(/[^A-Z]/g, '');
  inputText.value = toGroups(raw);
  // Move cursor to end after reformatting
  inputText.selectionStart = inputText.selectionEnd = inputText.value.length;

  currentEnigma.reset();
  const encoded = raw.split('').map(c => currentEnigma.encodeChar(c)).join('');
  outputText.value = toGroups(encoded);
  updatePositionDisplay();

  // Only light a lamp when a new letter was actually added
  if (raw.length > prevLength) {
    lightLamp(encoded[encoded.length - 1]);
  } else {
    lightLamp(null);
  }
});

document.getElementById('reset-rotors-btn').addEventListener('click', () => {
  if (!currentEnigma) return;
  currentEnigma.reset();
  inputText.value = '';
  outputText.value = '';
  lightLamp(null);
  updatePositionDisplay();
});

document.getElementById('clear-btn').addEventListener('click', () => {
  if (!currentEnigma) return;
  currentEnigma.reset();
  inputText.value = '';
  outputText.value = '';
  lightLamp(null);
  updatePositionDisplay();
});

// ── Copy output button ─────────────────────────────────────────────────────
document.getElementById('copy-btn').addEventListener('click', () => {
  const text = outputText.value;
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('copy-btn');
    btn.classList.add('copied');
    btn.title = t('copied-tooltip') || 'Kopiert!';
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.title = t('copy-tooltip') || 'Ausgabe kopieren';
    }, 1500);
  });
});

// ── Export / Import ────────────────────────────────────────────────────────
const codebookArea = document.getElementById('codebook-area');

document.getElementById('export-btn').addEventListener('click', () => {
  const config = collectSettings();
  codebookArea.value = exportConfig(config);
  codebookArea.select();
  try { document.execCommand('copy'); } catch(e) {}
});

document.getElementById('import-btn').addEventListener('click', () => {
  const json = codebookArea.value.trim();
  if (!json) { alert(t('alert-no-key') || 'Kein Schlüssel eingefügt.'); return; }
  try {
    const config = importConfig(json);
    loadConfigIntoUI(config);
    applySettings(config);
  } catch(e) {
    alert((t('alert-bad-key') || 'Ungültiger Schlüssel: ') + e.message);
  }
});

function loadConfigIntoUI(config) {
  modelSelect.value = config.model || 'Enigma I';
  rebuildRotorSlots(modelSelect.value);

  const slots = rotorSlotsContainer.querySelectorAll('.rotor-slot');
  const isM4 = config.model === 'M4';

  slots.forEach((slot, i) => {
    const nameSelect = slot.querySelector('[data-role="rotor-name"]');
    if (config.rotors && config.rotors[i]) nameSelect.value = config.rotors[i];
    if (!(isM4 && i === 0)) {
      const ringEl  = slot.querySelector('[data-role="ring"]');
      const startEl = slot.querySelector('[data-role="start"]');
      if (config.ringSettings && config.ringSettings[i]) ringEl.value = config.ringSettings[i];
      if (config.startPositions && config.startPositions[i]) startEl.value = config.startPositions[i];
    }
  });

  if (config.reflector) reflectorSelect.value = config.reflector;
  if (config.plugboard !== undefined) document.getElementById('plugboard-input').value = config.plugboard;
}

// ── Educational section toggles ───────────────────────────────────────────
document.querySelectorAll('.edu-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const content = document.getElementById(btn.dataset.target);
    const isOpen = content.classList.toggle('open');
    const label = (btn.dataset.i18n && window._i18n && window._i18n(btn.dataset.i18n)) || 'Hilfe';
    btn.textContent = (isOpen ? '▲ ' : '▼ ') + label;
  });
});

// ── Default state ──────────────────────────────────────────────────────────
statusBadge.classList.add('inactive');
statusBadge.textContent = 'Nicht konfiguriert'; // overridden by i18n on load
