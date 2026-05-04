'use strict';
(function () {
  const LS_KEY = 'enigmaTheme';
  const THEMES = [
    { id: 'nacht',    label: 'Nacht',    swatch: '#1a1a2e' },
    { id: 'bakelite', label: 'Bakelite', swatch: '#3a2e1e' },
  ];

  const btn     = document.getElementById('theme-btn');
  const wrapper = document.getElementById('theme-btn-wrapper');

  // Build dropdown
  const dropdown = document.createElement('div');
  dropdown.className = 'theme-dropdown';
  dropdown.id = 'theme-dropdown';

  THEMES.forEach(function (t) {
    const item = document.createElement('button');
    item.className = 'theme-item';
    item.dataset.themeId = t.id;
    const swatch = document.createElement('span');
    swatch.className = 'theme-swatch';
    swatch.style.background = t.swatch;
    item.appendChild(swatch);
    item.appendChild(document.createTextNode(t.label));
    item.addEventListener('click', function () {
      applyTheme(t.id);
      closeDropdown();
    });
    dropdown.appendChild(item);
  });

  wrapper.appendChild(dropdown);

  function applyTheme(id) {
    if (id === 'nacht') {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = id;
    }
    try { localStorage.setItem(LS_KEY, id); } catch (e) {}
    updateActiveItem(id);
  }

  function updateActiveItem(id) {
    dropdown.querySelectorAll('.theme-item').forEach(function (el) {
      el.classList.toggle('theme-item-active', el.dataset.themeId === id);
    });
  }

  function closeDropdown() { dropdown.classList.remove('open'); }
  window.closeThemeDropdown = closeDropdown;

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!dropdown.classList.contains('open') && window.closeLangDropdown) window.closeLangDropdown();
    dropdown.classList.toggle('open');
  });

  document.addEventListener('click', function (e) {
    if (!wrapper.contains(e.target)) closeDropdown();
  });

  // Init: restore saved theme
  var saved = null;
  try { saved = localStorage.getItem(LS_KEY); } catch (e) {}
  applyTheme(saved && THEMES.some(function (t) { return t.id === saved; }) ? saved : 'nacht');
})();
