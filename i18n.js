'use strict';

// ── i18n engine ───────────────────────────────────────────────────────────────
// Language data lives in languages/<CODE>.js  (window.ENIGMA_LANG_<CODE>)
// languages/manifest.js populates window.ENIGMA_LANGUAGES

const I18N_KEY = 'enigma-lang';
let _strings = {};

function t(key) {
  return _strings[key] ?? key;
}
// Expose for ui.js (loaded before i18n.js)
window._i18n = t;

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const val = _strings[el.dataset.i18n];
    if (val === undefined) return;
    // For edu-toggle buttons, preserve the ▼/▲ arrow prefix
    if (el.classList.contains('edu-toggle')) {
      const isOpen = document.getElementById(el.dataset.target)?.classList.contains('open');
      el.textContent = (isOpen ? '▲ ' : '▼ ') + val;
    } else {
      el.textContent = val;
    }
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const val = _strings[el.dataset.i18nHtml];
    if (val !== undefined) el.innerHTML = val;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const val = _strings[el.dataset.i18nPlaceholder];
    if (val !== undefined) el.placeholder = val;
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const val = _strings[el.dataset.i18nTitle];
    if (val !== undefined) el.title = val;
  });
  if (_strings['page-title']) document.title = _strings['page-title'];
}

function applyLanguageData(data) {
  _strings = data.strings || {};
  applyTranslations();
  // Rebuild dynamically-generated rotor slots so labels re-translate
  if (typeof rebuildRotorSlots === 'function') {
    const modelEl = document.getElementById('model-select');
    if (modelEl) rebuildRotorSlots(modelEl.value);
  }
}

function globalKeyFor(code) {
  // PT-BR → ENIGMA_LANG_PT_BR
  return 'ENIGMA_LANG_' + code.replace(/-/g, '_');
}

function applyDir(data) {
  document.documentElement.dir = data.dir === 'rtl' ? 'rtl' : 'ltr';
}

function loadLanguage(code) {
  return new Promise((resolve, reject) => {
    const globalKey = globalKeyFor(code);
    if (window[globalKey]) {
      localStorage.setItem(I18N_KEY, code);
      applyDir(window[globalKey]);
      applyLanguageData(window[globalKey]);
      renderLanguageDropdown();
      resolve();
      return;
    }
    // Load the .js file via script tag (file:// compatible)
    const script = document.createElement('script');
    script.src = 'languages/' + code + '.js';
    script.onload = () => {
      if (window[globalKey]) {
        localStorage.setItem(I18N_KEY, code);
        applyDir(window[globalKey]);
        applyLanguageData(window[globalKey]);
        renderLanguageDropdown();
        resolve();
      } else {
        reject(new Error('Language data not found after loading ' + code));
      }
    };
    script.onerror = () => reject(new Error('Cannot load language: ' + code));
    document.head.appendChild(script);
  });
}

// ── Globe button & dropdown ───────────────────────────────────────────────────
let dropdownOpen = false;

function columnCount(n) {
  if (n <= 5)  return 1;
  if (n <= 10) return 2;
  return 3;
}

function renderLanguageDropdown() {
  const existing = document.getElementById('lang-dropdown');
  if (existing) existing.remove();
  if (!dropdownOpen) return;

  const langs = window.ENIGMA_LANGUAGES || [];
  const cols = columnCount(langs.length);
  const current = localStorage.getItem(I18N_KEY) || 'DE';

  const dropdown = document.createElement('div');
  dropdown.id = 'lang-dropdown';
  dropdown.className = 'lang-dropdown';
  // Start with auto columns so items render at natural width
  dropdown.style.gridTemplateColumns = `repeat(${cols}, auto)`;

  langs.forEach(lang => {
    const item = document.createElement('button');
    item.className = 'lang-item' + (lang.code === current ? ' lang-item-active' : '');
    item.innerHTML = `<span class="lang-code">${lang.code}</span><span class="lang-name">${lang.name}</span>`;
    item.addEventListener('click', e => {
      e.stopPropagation();
      dropdownOpen = false;
      loadLanguage(lang.code);
    });
    dropdown.appendChild(item);
  });

  const wrapper = document.getElementById('lang-btn-wrapper');
  wrapper.appendChild(dropdown);

  // After paint: measure widest item, then lock all columns to that width
  requestAnimationFrame(() => {
    const items = dropdown.querySelectorAll('.lang-item');
    let maxW = 0;
    items.forEach(el => { maxW = Math.max(maxW, el.getBoundingClientRect().width); });
    if (maxW > 0) dropdown.style.gridTemplateColumns = `repeat(${cols}, ${maxW}px)`;
  });
}

function toggleDropdown(e) {
  e.stopPropagation();
  dropdownOpen = !dropdownOpen;
  renderLanguageDropdown();
}

document.addEventListener('click', () => {
  if (dropdownOpen) {
    dropdownOpen = false;
    renderLanguageDropdown();
  }
});

// ── Initialise on DOMContentLoaded ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('lang-btn');
  if (btn) btn.addEventListener('click', toggleDropdown);

  const saved = localStorage.getItem(I18N_KEY) || 'DE';
  loadLanguage(saved).catch(() => {
    if (saved !== 'DE') loadLanguage('DE').catch(() => {});
  });
});
