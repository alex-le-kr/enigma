'use strict';

// ── i18n engine ───────────────────────────────────────────────────────────────
// Language data is fetched from languages/<CODE>.json via the local server.
// languages/manifest.json lists all available languages.

const I18N_KEY = 'enigma-lang';
let _strings = {};
let _languages = [];

function t(key) {
  return _strings[key] ?? key;
}
// Expose for ui.js (loaded before i18n.js)
window._i18n = t;

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const val = _strings[el.dataset.i18n];
    if (val === undefined) return;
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
  if (typeof rebuildRotorSlots === 'function') {
    const modelEl = document.getElementById('model-select');
    if (modelEl) rebuildRotorSlots(modelEl.value);
  }
  if (typeof window._onLangLoad === 'function') window._onLangLoad();
}

function applyDir(data) {
  document.documentElement.dir  = data.dir === 'rtl' ? 'rtl' : 'ltr';
  document.documentElement.lang = (data.code || 'de').toLowerCase().replace('_', '-');
}

function loadLanguage(code) {
  return fetch('languages/' + code + '.json')
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' loading ' + code);
      return res.json();
    })
    .then(data => {
      localStorage.setItem(I18N_KEY, code);
      applyDir(data);
      applyLanguageData(data);
      renderLanguageDropdown();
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

  const cols    = columnCount(_languages.length);
  const current = localStorage.getItem(I18N_KEY) || 'DE';

  const dropdown = document.createElement('div');
  dropdown.id = 'lang-dropdown';
  dropdown.className = 'lang-dropdown';
  dropdown.style.gridTemplateColumns = `repeat(${cols}, auto)`;

  _languages.forEach(lang => {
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

  requestAnimationFrame(() => {
    const items = dropdown.querySelectorAll('.lang-item');
    let maxW = 0;
    items.forEach(el => { maxW = Math.max(maxW, el.getBoundingClientRect().width); });
    if (maxW > 0) dropdown.style.gridTemplateColumns = `repeat(${cols}, ${maxW}px)`;
  });
}

function closeLangDropdown() {
  dropdownOpen = false;
  renderLanguageDropdown();
}
window.closeLangDropdown = closeLangDropdown;

function toggleDropdown(e) {
  e.stopPropagation();
  if (!dropdownOpen && window.closeThemeDropdown) window.closeThemeDropdown();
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

  // Fetch manifest first, then load the saved language
  fetch('languages/manifest.json')
    .then(res => res.json())
    .then(langs => {
      _languages = langs;
      return loadLanguage(saved);
    })
    .catch(() => {
      // Manifest failed or saved language failed — fall back to DE
      if (saved !== 'DE') {
        return fetch('languages/manifest.json')
          .then(res => res.json())
          .then(langs => { _languages = langs; })
          .catch(() => {})
          .then(() => loadLanguage('DE'));
      }
    });
});
