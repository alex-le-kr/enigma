'use strict';
(function () {

  const RL = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));

  // ── DOM refs ───────────────────────────────────────────────────────────────
  const modeSendBtn   = document.getElementById('funk-mode-send');
  const modeRecvBtn   = document.getElementById('funk-mode-recv');
  const sendPanel     = document.getElementById('funk-send-panel');
  const recvPanel     = document.getElementById('funk-recv-panel');
  const funkBanner    = document.getElementById('funk-banner');

  // Send — key selection
  const grundInputs   = [0,1,2].map(i => document.getElementById(`funk-grund-${i}`));
  const spruchInputs  = [0,1,2].map(i => document.getElementById(`funk-spruch-${i}`));
  const kennInputs    = [0,1,2].map(i => document.getElementById(`funk-kenn-${i}`));
  const fillInputs    = [0,1].map(i => document.getElementById(`funk-fill-${i}`));
  const randGrundBtn  = document.getElementById('funk-rand-grund');
  const randSpruchBtn = document.getElementById('funk-rand-spruch');
  const randFillBtn   = document.getElementById('funk-rand-fill');
  const indicatorRow  = document.getElementById('funk-indicator-row');
  const indicatorVal  = document.getElementById('funk-indicator-value');
  const kennRow       = document.getElementById('funk-kenn-row');
  const kennVal       = document.getElementById('funk-kenn-value');
  const sendError     = document.getElementById('funk-send-error');
  const confirmBtn    = document.getElementById('funk-confirm-btn');
  const resetSendBtn  = document.getElementById('funk-reset-send-btn');

  // Send — text status bar
  const textStatusBar     = document.getElementById('funk-text-status');
  const textStatusMsg     = document.getElementById('funk-text-status-msg');
  const gotoPrepBtn       = document.getElementById('funk-goto-prep');
  const plaintextStrip    = document.getElementById('funk-plaintext-strip');

  // Send — machine / lamp (independent)
  const plaintextCard     = document.getElementById('funk-plaintext-card');
  const machineCard       = document.getElementById('funk-machine-card');
  const lampCard          = document.getElementById('funk-lamp-card');
  const funkPositionDisp  = document.getElementById('funk-position-display');
  const funkModelBadge    = document.getElementById('funk-model-badge');
  const typingCard        = document.getElementById('funk-typing-card');
  const typingZone        = document.getElementById('funk-typing-zone');
  const typingContent     = document.getElementById('funk-typing-content');
  const outputCard        = document.getElementById('funk-output-card');
  const spruchkopfLine    = document.getElementById('funk-spruchkopf-line');
  const cipherPaperText   = document.getElementById('funk-cipher-paper-text');
  const copyResultBtn     = document.getElementById('funk-copy-result');

  // Cards to lock after confirm
  const cardGrund   = document.getElementById('funk-card-grund');
  const cardSpruch  = document.getElementById('funk-card-spruch');
  const cardKenn    = document.getElementById('funk-card-kenn');
  const cardConfirm = document.getElementById('funk-card-confirm');

  // Receive
  const recvHeader    = document.getElementById('funk-recv-header');
  const recvParsed    = document.getElementById('funk-recv-parsed');
  const parsedTime    = document.getElementById('funk-parsed-time-val');
  const parsedLen     = document.getElementById('funk-parsed-len-val');
  const parsedGrund   = document.getElementById('funk-parsed-grund-val');
  const parsedInd     = document.getElementById('funk-parsed-ind-val');
  const headerError   = document.getElementById('funk-recv-header-error');
  const recoverBtn    = document.getElementById('funk-recover-btn');
  const spruchkeyRow  = document.getElementById('funk-spruchkey-row');
  const spruchkeyVal  = document.getElementById('funk-spruchkey-value');
  const recoverError  = document.getElementById('funk-recover-error');
  const recvKenn      = document.getElementById('funk-recv-kenn');
  const kennCheckRow  = document.getElementById('funk-kenn-check-row');
  const kennCheckVal  = document.getElementById('funk-kenn-check-val');
  const recvCipher    = document.getElementById('funk-recv-cipher');
  const decryptError  = document.getElementById('funk-decrypt-error');
  const decryptBtn    = document.getElementById('funk-decrypt-btn');
  const decryptResult = document.getElementById('funk-decrypt-result');
  const plainTextOut  = document.getElementById('funk-plain-text');
  const copyPlainBtn  = document.getElementById('funk-copy-plain');

  // ── Independent send machine state ────────────────────────────────────────
  let funkEnigma   = null;   // independent machine for send panel
  let cipherRawOut = '';     // accumulated ciphertext letters
  let lampTimer    = null;
  let sendLocked   = false;  // true after Schlüssel bestätigen

  // ── Banner ─────────────────────────────────────────────────────────────────
  function updateFunkBanner() {
    if (!window.currentEnigma) {
      funkBanner.textContent = (window._i18n && window._i18n('banner-not-configured')) || 'Settings not applied yet.';
      funkBanner.style.display = 'block';
    } else {
      funkBanner.style.display = 'none';
    }
  }
  window.funkUpdateBanner = updateFunkBanner;

  // ── Mode toggle ────────────────────────────────────────────────────────────
  modeSendBtn.addEventListener('click', () => {
    modeSendBtn.classList.add('active');
    modeRecvBtn.classList.remove('active');
    sendPanel.style.display = '';
    recvPanel.style.display = 'none';
  });

  modeRecvBtn.addEventListener('click', () => {
    modeRecvBtn.classList.add('active');
    modeSendBtn.classList.remove('active');
    recvPanel.style.display = '';
    sendPanel.style.display = 'none';
  });

  // ── Navigate to Textvorbereitung ──────────────────────────────────────────
  if (gotoPrepBtn) {
    gotoPrepBtn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      const btn = document.querySelector('[data-tab="tab-textvorbereitung"]');
      if (btn) btn.classList.add('active');
      const panel = document.getElementById('tab-textvorbereitung');
      if (panel) panel.classList.add('active');
    });
  }

  // ── Update text status bar ────────────────────────────────────────────────
  function updateTextStatus() {
    const text = sendPanel.dataset.plaintext || '';
    if (text) {
      const n = text.length;
      const label = (window._i18n && window._i18n('funk-charcount')) || '{n} Buchstaben';
      const readyLabel = (window._i18n && window._i18n('funk-text-ready')) || '✓ Text bereit —';
      textStatusMsg.textContent = readyLabel + ' ' + label.replace('{n}', n);
      textStatusBar.classList.remove('funk-text-status--empty');
      textStatusBar.classList.add('funk-text-status--ready');
      gotoPrepBtn.style.display = 'none';
    } else {
      const emptyLabel = (window._i18n && window._i18n('funk-paper-empty')) || 'Noch kein Text übergeben.';
      textStatusMsg.textContent = emptyLabel;
      textStatusBar.classList.remove('funk-text-status--ready');
      textStatusBar.classList.add('funk-text-status--empty');
      gotoPrepBtn.style.display = '';
    }
  }

  // ── Populate plaintext when text is transferred from Textvorbereitung ─────
  function populatePlainPaper(text) {
    if (!text) return;
    sendPanel.dataset.plaintext = text;
    updateTextStatus();
    // Reset send state if previously locked
    if (sendLocked) resetSendState();
  }

  // ── Build plaintext strip with per-letter spans ───────────────────────────
  function buildPlaintextStrip(text) {
    plaintextStrip.innerHTML = '';
    for (let i = 0; i < text.length; i++) {
      const span = document.createElement('span');
      span.className = 'funk-pt-letter';
      span.dataset.idx = i;
      span.textContent = text[i];
      plaintextStrip.appendChild(span);
      // Insert a thin space after every 5th letter for grouping
      if ((i + 1) % 5 === 0 && i < text.length - 1) {
        plaintextStrip.appendChild(document.createTextNode(' '));
      }
    }
    advancePlaintextCursor(0);
  }

  function advancePlaintextCursor(pos) {
    plaintextStrip.querySelectorAll('.funk-pt-letter').forEach(el => {
      const idx = parseInt(el.dataset.idx, 10);
      el.classList.toggle('funk-pt-done',    idx < pos);
      el.classList.toggle('funk-pt-current', idx === pos);
    });
    // Scroll current letter into view
    const cur = plaintextStrip.querySelector('.funk-pt-current');
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // Called from ui.js when "→ An Funkspruch übergeben" is clicked
  updateTextStatus(); // set initial empty state

  window.funkReceivePlaintext = function(text) {
    // Switch to Funkspruch tab
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    const btn = document.querySelector('[data-tab="tab-funkspruch"]');
    if (btn) btn.classList.add('active');
    const panel = document.getElementById('tab-funkspruch');
    if (panel) panel.classList.add('active');
    if (window.funkUpdateBanner) window.funkUpdateBanner();
    populatePlainPaper(text);
  };

  // ── Letter inputs: uppercase, auto-advance ─────────────────────────────────
  function wireLetterInputs(inputs) {
    inputs.forEach((inp, i) => {
      inp.addEventListener('input', () => {
        inp.value = inp.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(-1);
        if (inp.value && i < inputs.length - 1) inputs[i + 1].focus();
        onSendInputChange();
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !inp.value && i > 0) inputs[i - 1].focus();
      });
      inp.addEventListener('paste', e => {
        e.preventDefault();
        const letters = (e.clipboardData.getData('text') || '')
          .replace(/[^A-Za-z]/g, '').toUpperCase();
        inputs.forEach((target, j) => {
          if (letters[j - i] !== undefined) target.value = letters[j - i];
        });
        const filled = Math.min(i + letters.length, inputs.length) - 1;
        inputs[filled].focus();
        onSendInputChange();
      });
    });
  }

  wireLetterInputs(grundInputs);
  wireLetterInputs(spruchInputs);
  wireLetterInputs(kennInputs);
  wireLetterInputs(fillInputs);

  // ── Randomise buttons ──────────────────────────────────────────────────────
  randGrundBtn.addEventListener('click', () => {
    grundInputs.forEach(inp => { inp.value = RL(); });
    onSendInputChange();
  });

  randSpruchBtn.addEventListener('click', () => {
    spruchInputs.forEach(inp => { inp.value = RL(); });
    onSendInputChange();
  });

  randFillBtn.addEventListener('click', () => {
    fillInputs.forEach(inp => { inp.value = RL(); });
    onSendInputChange();
  });

  // ── Live indicator: encrypt Spruchschlüssel at Grundstellung ──────────────
  function onSendInputChange() {
    if (sendLocked) return;

    const grund  = grundInputs.map(i => i.value).join('');
    const spruch = spruchInputs.map(i => i.value).join('');

    if (grund.length === 3 && spruch.length === 3 && /^[A-Z]{3}$/.test(grund) && /^[A-Z]{3}$/.test(spruch)) {
      if (!window.currentConfig) { indicatorRow.style.display = 'none'; return; }
      try {
        const positions = window.currentConfig.startPositions.slice();
        const offset = positions.length - 3;
        const tempCfg = Object.assign({}, window.currentConfig, {
          startPositions: positions.map((p, idx) => idx >= offset ? grund[idx - offset] : p),
        });
        const machine = new Enigma(tempCfg);
        const indicator = spruch.split('').map(c => machine.encodeChar(c)).join('');
        indicatorVal.textContent = indicator;
        indicatorRow.style.display = '';
      } catch(e) {
        indicatorRow.style.display = 'none';
      }
    } else {
      indicatorRow.style.display = 'none';
    }

    // Live Kenngruppe display
    const kenn    = kennInputs.map(i => i.value).join('');
    const filler1 = fillInputs[0].value;
    const filler2 = fillInputs[1].value;
    if (kenn.length === 3 && /^[A-Z]{3}$/.test(kenn) && filler1 && filler2) {
      const permuted  = permute(kenn);
      const disguised = filler1 + filler2 + permuted;
      kennVal.textContent = disguised;
      kennRow.style.display = '';
      kennRow.dataset.disguised = disguised;
    } else {
      kennRow.style.display = 'none';
      kennRow.dataset.disguised = '';
    }
  }

  kennInputs.forEach(inp => inp.addEventListener('input', onSendInputChange));
  fillInputs.forEach(inp => inp.addEventListener('input', onSendInputChange));

  function permute(three) {
    const arr = three.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
  }

  // ── Confirm: lock upper cards, init independent machine at Spruchschlüssel ─
  confirmBtn.addEventListener('click', () => {
    sendError.textContent = '';

    if (!window.currentConfig) {
      sendError.textContent = (window._i18n && window._i18n('alert-no-config')) || 'Please apply settings first.';
      return;
    }

    const plaintext = sendPanel.dataset.plaintext || '';
    if (!plaintext) {
      sendError.textContent = (window._i18n && window._i18n('funk-error-no-text')) || 'Please enter a message.';
      return;
    }

    const grund  = grundInputs.map(i => i.value).join('');
    const spruch = spruchInputs.map(i => i.value).join('');
    const kenn   = kennInputs.map(i => i.value).join('');

    if (!/^[A-Z]{3}$/.test(grund)) {
      sendError.textContent = (window._i18n && window._i18n('funk-error-grund')) || 'Please enter a valid Grundstellung (3 letters).';
      return;
    }
    if (!/^[A-Z]{3}$/.test(spruch)) {
      sendError.textContent = (window._i18n && window._i18n('funk-error-spruch')) || 'Please enter a valid Spruchschlüssel (3 letters).';
      return;
    }
    if (!/^[A-Z]{3}$/.test(kenn)) {
      sendError.textContent = (window._i18n && window._i18n('funk-error-kenn')) || 'Please enter the 3-letter Kenngruppe from the key sheet.';
      return;
    }
    const fill = fillInputs.map(i => i.value).join('');
    if (!/^[A-Z]{2}$/.test(fill)) {
      sendError.textContent = (window._i18n && window._i18n('funk-error-fill')) || 'Please enter 2 filler letters for the Kenngruppe.';
      return;
    }

    // Compute indicator (spruch encrypted at grund)
    const positions = window.currentConfig.startPositions.slice();
    const offset    = positions.length - 3;
    const grundCfg  = Object.assign({}, window.currentConfig, {
      startPositions: positions.map((p, i) => i >= offset ? grund[i - offset] : p),
    });
    const keyMachine = new Enigma(grundCfg);
    const indicator  = spruch.split('').map(c => keyMachine.encodeChar(c)).join('');

    // Store header info for final assembly
    const now = new Date();
    const hh  = String(now.getHours()).padStart(2, '0');
    const mm  = String(now.getMinutes()).padStart(2, '0');
    const timeVal = hh + mm;
    cardConfirm.dataset.timeVal  = timeVal;
    cardConfirm.dataset.indicator = indicator;
    cardConfirm.dataset.grund    = grund;
    cardConfirm.dataset.kenn     = kennRow.dataset.disguised || (fill + permute(kenn));
    cardConfirm.dataset.spruch   = spruch;

    // Init independent machine at Spruchschlüssel
    const spruchPositions = positions.map((p, i) => i >= offset ? spruch[i - offset] : p);
    const msgCfg = Object.assign({}, window.currentConfig, { startPositions: spruchPositions });
    try {
      funkEnigma = new Enigma(msgCfg);
    } catch(e) {
      sendError.textContent = e.message;
      return;
    }

    cipherRawOut = '';
    sendLocked = true;

    // Lock upper cards
    [cardGrund, cardSpruch, cardKenn].forEach(c => c.classList.add('funk-locked'));

    // Show machine state
    funkModelBadge.textContent   = window.currentConfig.model;
    funkModelBadge.style.display = '';
    updateFunkPositionDisplay();
    machineCard.style.display = '';
    lampCard.style.display    = '';

    // Show plaintext reference, typing + output cards
    buildPlaintextStrip(plaintext);
    plaintextCard.style.display = '';
    typingCard.style.display    = '';
    outputCard.style.display    = '';

    // Spruchkopf line (without ciphertext count yet)
    spruchkopfLine.textContent = `${timeVal} – = ${grund.toLowerCase()} ${indicator.toLowerCase()} =`;
    cipherPaperText.textContent = '';

    // Toggle confirm/reset buttons
    confirmBtn.style.display    = 'none';
    resetSendBtn.style.display  = '';

    // Focus typing zone
    typingZone.focus();
  });

  // ── Reset send state ───────────────────────────────────────────────────────
  resetSendBtn.addEventListener('click', resetSendState);

  function resetSendState() {
    sendLocked = false;
    funkEnigma = null;
    cipherRawOut = '';
    [cardGrund, cardSpruch, cardKenn].forEach(c => c.classList.remove('funk-locked'));
    plaintextCard.style.display = 'none';
    machineCard.style.display   = 'none';
    lampCard.style.display      = 'none';
    typingCard.style.display    = 'none';
    outputCard.style.display    = 'none';
    confirmBtn.style.display    = '';
    resetSendBtn.style.display  = 'none';
    sendError.textContent       = '';
    plaintextStrip.innerHTML    = '';
    clearFunkLamps();
  }

  // ── Independent position display ──────────────────────────────────────────
  function updateFunkPositionDisplay() {
    if (!funkEnigma || !window.currentConfig) return;
    const positions = funkEnigma.getPositions();
    funkPositionDisp.innerHTML = '';
    positions.forEach((p, i) => {
      const box = document.createElement('div');
      box.className = 'pos-box';
      const lbl = document.createElement('span');
      lbl.className = 'pos-label';
      const isM4Extra = window.currentConfig.model === 'M4' && i === 0;
      lbl.textContent = isM4Extra
        ? ((window._i18n && window._i18n('rotor-pos-extra')) || 'Extra')
        : (((window._i18n && window._i18n('rotor-pos-label')) || 'R{n}').replace('{n}', i + 1));
      box.appendChild(lbl);
      const name = document.createElement('span');
      name.className = 'pos-name';
      name.textContent = window.currentConfig.rotors[i];
      box.appendChild(name);
      box.appendChild(document.createTextNode(p));
      funkPositionDisp.appendChild(box);
    });
  }

  // ── Independent lamp ──────────────────────────────────────────────────────
  function lightFunkLamp(letter) {
    document.querySelectorAll('[id^="funk-lamp-"].lit').forEach(el => el.classList.remove('lit'));
    if (lampTimer) clearTimeout(lampTimer);
    if (!letter) return;
    const el = document.getElementById('funk-lamp-' + letter);
    if (el) {
      el.classList.add('lit');
      lampTimer = setTimeout(() => el.classList.remove('lit'), 350);
    }
  }

  function clearFunkLamps() {
    if (lampTimer) clearTimeout(lampTimer);
    document.querySelectorAll('[id^="funk-lamp-"].lit').forEach(el => el.classList.remove('lit'));
  }

  // ── Typing zone ────────────────────────────────────────────────────────────
  typingZone.setAttribute('tabindex', '0');
  typingZone.addEventListener('focus', () => typingZone.classList.add('focused'));
  typingZone.addEventListener('blur',  () => {
    typingZone.classList.remove('focused');
    typingContent.textContent = (window._i18n && window._i18n('funk-typing-prompt')) || 'Buchstabe tippen (A–Z) …';
    typingContent.classList.remove('funk-typing-lit');
  });

  typingZone.addEventListener('keydown', e => {
    if (!sendLocked || !funkEnigma) return;
    if (/^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      const letter  = e.key.toUpperCase();
      const cipher  = funkEnigma.encodeChar(letter);
      cipherRawOut += cipher;

      // Flash lamp
      lightFunkLamp(cipher);

      // Flash letter in typing zone
      typingContent.textContent = cipher;
      typingContent.classList.add('funk-typing-lit');
      setTimeout(() => {
        typingContent.textContent = (window._i18n && window._i18n('funk-typing-prompt')) || 'Buchstabe tippen (A–Z) …';
        typingContent.classList.remove('funk-typing-lit');
      }, 350);

      // Update position display
      updateFunkPositionDisplay();

      // Advance plaintext cursor
      advancePlaintextCursor(cipherRawOut.length);

      // Update cipher paper
      updateCipherPaper();
    }
  });

  typingZone.addEventListener('click', () => typingZone.focus());

  function toGroups(text) {
    return text.match(/.{1,5}/g)?.join(' ') ?? '';
  }

  function updateCipherPaper() {
    const disguised  = cardConfirm.dataset.kenn || '';
    const groups     = toGroups(cipherRawOut);
    const timeVal    = cardConfirm.dataset.timeVal || '0000';
    const grund      = cardConfirm.dataset.grund  || '???';
    const indicator  = cardConfirm.dataset.indicator || '???';

    // Update spruchkopf with current char count
    spruchkopfLine.textContent = `${timeVal} ${cipherRawOut.length} = ${grund.toLowerCase()} ${indicator.toLowerCase()} =`;

    cipherPaperText.textContent = disguised + (groups ? ' ' + groups : '');
  }

  // ── Copy result ─────────────────────────────────────────────────────────────
  copyResultBtn.addEventListener('click', () => {
    const header = spruchkopfLine.textContent;
    const body   = cipherPaperText.textContent;
    copyText(header + '\n' + body, copyResultBtn);
  });

  // ── RECEIVE ────────────────────────────────────────────────────────────────

  recvHeader.addEventListener('input', () => {
    headerError.textContent = '';
    recvParsed.style.display = 'none';
    spruchkeyRow.style.display = 'none';
    spruchkeyVal.textContent = '';
    recoverError.textContent = '';

    const val = recvHeader.value.trim();
    if (!val) return;

    const parsed = parseSpruchkopf(val);
    if (!parsed) {
      headerError.textContent = (window._i18n && window._i18n('funk-error-header')) || 'Invalid header. Expected: HHMM COUNT = GRUND IND =';
      return;
    }

    parsedTime.textContent  = parsed.time;
    parsedLen.textContent   = parsed.length;
    parsedGrund.textContent = parsed.grund.toUpperCase();
    parsedInd.textContent   = parsed.indicator.toUpperCase();
    recvParsed.style.display = '';
    recvParsed.dataset.grund     = parsed.grund.toUpperCase();
    recvParsed.dataset.indicator = parsed.indicator.toUpperCase();
  });

  function parseSpruchkopf(s) {
    const m = s.match(/^(\d{3,4})\s+(\d+)\s*=\s*([A-Za-z]{3})\s+([A-Za-z]{3})\s*=\s*$/);
    if (!m) return null;
    return { time: m[1], length: m[2], grund: m[3], indicator: m[4] };
  }

  recoverBtn.addEventListener('click', () => {
    recoverError.textContent = '';
    spruchkeyRow.style.display = 'none';

    if (!window.currentConfig) {
      recoverError.textContent = (window._i18n && window._i18n('alert-no-config')) || 'Please apply settings first.';
      return;
    }

    const grund     = recvParsed.dataset.grund;
    const indicator = recvParsed.dataset.indicator;
    if (!grund || !indicator) {
      recoverError.textContent = (window._i18n && window._i18n('funk-error-parse-first')) || 'Please enter a valid message header first.';
      return;
    }

    try {
      const positions = window.currentConfig.startPositions.slice();
      const offset    = positions.length - 3;
      const grundCfg  = Object.assign({}, window.currentConfig, {
        startPositions: positions.map((p, i) => i >= offset ? grund[i - offset] : p),
      });
      const machine    = new Enigma(grundCfg);
      const spruchKey  = indicator.split('').map(c => machine.encodeChar(c)).join('');
      spruchkeyVal.textContent = spruchKey;
      spruchkeyRow.style.display = '';
      spruchkeyRow.dataset.spruchkey = spruchKey;
    } catch(e) {
      recoverError.textContent = e.message;
    }
  });

  recvKenn.addEventListener('input', () => {
    kennCheckRow.style.display = 'none';
    const val = recvKenn.value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (val.length === 5) {
      const three  = val.slice(2);
      const sorted = three.split('').sort().join('');
      kennCheckVal.textContent = sorted;
      kennCheckRow.style.display = '';
    }
  });

  decryptBtn.addEventListener('click', () => {
    decryptError.textContent = '';
    decryptResult.style.display = 'none';

    if (!window.currentConfig) {
      decryptError.textContent = (window._i18n && window._i18n('alert-no-config')) || 'Please apply settings first.';
      return;
    }

    const spruchKey = spruchkeyRow.dataset.spruchkey;
    if (!spruchKey) {
      decryptError.textContent = (window._i18n && window._i18n('funk-error-recover-first')) || 'Please recover the message key first (Step 2).';
      return;
    }

    const cipherRaw = recvCipher.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!cipherRaw) {
      decryptError.textContent = (window._i18n && window._i18n('funk-error-no-cipher')) || 'Please enter the ciphertext.';
      return;
    }

    try {
      const positions = window.currentConfig.startPositions.slice();
      const offset    = positions.length - 3;
      const msgCfg    = Object.assign({}, window.currentConfig, {
        startPositions: positions.map((p, i) => i >= offset ? spruchKey[i - offset] : p),
      });
      const machine  = new Enigma(msgCfg);
      const plainRaw = cipherRaw.split('').map(c => machine.encodeChar(c)).join('');
      plainTextOut.textContent = toGroups(plainRaw);
      decryptResult.style.display = '';
    } catch(e) {
      decryptError.textContent = e.message;
    }
  });

  copyPlainBtn.addEventListener('click', () => copyText(plainTextOut.textContent, copyPlainBtn));

  // ── Copy helper ────────────────────────────────────────────────────────────
  function copyText(text, btn) {
    navigator.clipboard.writeText(text).then(() => {
      const orig = btn.textContent;
      const tip  = (window._i18n && window._i18n('copied-tooltip')) || 'Copied!';
      btn.textContent = tip;
      setTimeout(() => { btn.textContent = orig; }, 1500);
    }).catch(() => {});
  }

})();
