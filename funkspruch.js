'use strict';
(function () {

  const RL = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));

  // ── DOM refs ───────────────────────────────────────────────────────────────
  const modeSendBtn   = document.getElementById('funk-mode-send');
  const modeRecvBtn   = document.getElementById('funk-mode-recv');
  const sendPanel     = document.getElementById('funk-send-panel');
  const recvPanel     = document.getElementById('funk-recv-panel');
  const funkBanner    = document.getElementById('funk-banner');

  // Send
  const plaintext     = document.getElementById('funk-plaintext');
  const charCount     = document.getElementById('funk-charcount');
  const grundInputs   = [0,1,2].map(i => document.getElementById(`funk-grund-${i}`));
  const spruchInputs  = [0,1,2].map(i => document.getElementById(`funk-spruch-${i}`));
  const kennInputs    = [0,1,2].map(i => document.getElementById(`funk-kenn-${i}`));
  const randGrundBtn  = document.getElementById('funk-rand-grund');
  const randSpruchBtn = document.getElementById('funk-rand-spruch');
  const indicatorRow  = document.getElementById('funk-indicator-row');
  const indicatorVal  = document.getElementById('funk-indicator-value');
  const kennRow       = document.getElementById('funk-kenn-row');
  const kennVal       = document.getElementById('funk-kenn-value');
  const timeInput     = document.getElementById('funk-time');
  const generateBtn   = document.getElementById('funk-generate-btn');
  const sendError     = document.getElementById('funk-send-error');
  const resultWrap    = document.getElementById('funk-result-wrap');
  const resultText    = document.getElementById('funk-result-text');
  const copyResultBtn = document.getElementById('funk-copy-result');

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
    });
  }

  wireLetterInputs(grundInputs);
  wireLetterInputs(spruchInputs);
  wireLetterInputs(kennInputs);

  // ── Randomise buttons ──────────────────────────────────────────────────────
  randGrundBtn.addEventListener('click', () => {
    grundInputs.forEach(inp => { inp.value = RL(); });
    onSendInputChange();
  });

  randSpruchBtn.addEventListener('click', () => {
    spruchInputs.forEach(inp => { inp.value = RL(); });
    onSendInputChange();
  });

  // ── Char count on plaintext ────────────────────────────────────────────────
  plaintext.addEventListener('input', () => {
    const raw = plaintext.value.toUpperCase().replace(/[^A-Z]/g, '');
    const n = raw.length;
    const label = (window._i18n && window._i18n('funk-charcount')) || '{n} Buchstaben';
    charCount.textContent = n > 0 ? label.replace('{n}', n) : '';
  });

  // ── Live indicator: encrypt Spruchschlüssel at Grundstellung ──────────────
  function onSendInputChange() {
    const grund  = grundInputs.map(i => i.value).join('');
    const spruch = spruchInputs.map(i => i.value).join('');

    if (grund.length === 3 && spruch.length === 3 && /^[A-Z]{3}$/.test(grund) && /^[A-Z]{3}$/.test(spruch)) {
      if (!window.currentConfig) { indicatorRow.style.display = 'none'; return; }
      try {
        const cfg = Object.assign({}, window.currentConfig, {
          startPositions: [...(window.currentConfig.startPositions.slice(0, -3)), ...grund.split('')],
        });
        // For M4 the start positions array has 4 entries; Grundstellung replaces the last 3
        const positions = window.currentConfig.startPositions.slice();
        const offset = positions.length - 3;
        const tempCfg = Object.assign({}, window.currentConfig, {
          startPositions: positions.map((p, i) => i >= offset ? grund[i - offset] : p),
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
    const kenn = kennInputs.map(i => i.value).join('');
    if (kenn.length === 3 && /^[A-Z]{3}$/.test(kenn)) {
      const permuted = permute(kenn);
      const filler1  = RL();
      const filler2  = RL();
      kennVal.textContent = filler1 + filler2 + permuted;
      kennRow.style.display = '';
      // Store for use by generate
      kennRow.dataset.disguised = filler1 + filler2 + permuted;
    } else {
      kennRow.style.display = 'none';
      kennRow.dataset.disguised = '';
    }
  }

  kennInputs.forEach(inp => inp.addEventListener('input', onSendInputChange));

  function permute(three) {
    const arr = three.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
  }

  // ── Initialise time field ──────────────────────────────────────────────────
  function initTime() {
    const now = new Date();
    const hh  = String(now.getHours()).padStart(2, '0');
    const mm  = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = hh + mm;
  }

  // ── Generate Funkspruch ────────────────────────────────────────────────────
  generateBtn.addEventListener('click', () => {
    sendError.textContent = '';
    resultWrap.style.display = 'none';

    if (!window.currentConfig) {
      sendError.textContent = (window._i18n && window._i18n('alert-no-config')) || 'Please apply settings first.';
      return;
    }

    const raw = plaintext.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!raw) {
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

    const timeVal = timeInput.value.replace(/\D/g, '').padStart(4, '0').slice(0, 4);

    // Encrypt Spruchschlüssel at Grundstellung
    const positions = window.currentConfig.startPositions.slice();
    const offset    = positions.length - 3;
    const grundCfg  = Object.assign({}, window.currentConfig, {
      startPositions: positions.map((p, i) => i >= offset ? grund[i - offset] : p),
    });
    const keyMachine = new Enigma(grundCfg);
    const indicator  = spruch.split('').map(c => keyMachine.encodeChar(c)).join('');

    // Encrypt message at Spruchschlüssel
    const spruchPositions = positions.map((p, i) => i >= offset ? spruch[i - offset] : p);
    const msgCfg = Object.assign({}, window.currentConfig, { startPositions: spruchPositions });
    const msgMachine = new Enigma(msgCfg);
    const cipherRaw  = raw.split('').map(c => msgMachine.encodeChar(c)).join('');
    const cipherGroups = toGroups(cipherRaw);

    // Build Kenngruppe group
    const disguised = kennRow.dataset.disguised || (RL() + RL() + permute(kenn));

    // Spruchkopf
    const header = `${timeVal} ${raw.length} = ${grund.toLowerCase()} ${indicator.toLowerCase()} =`;

    resultText.textContent = `${header}\n${disguised} ${cipherGroups}`;
    resultWrap.style.display = '';
  });

  function toGroups(text) {
    return text.match(/.{1,5}/g)?.join(' ') ?? '';
  }

  copyResultBtn.addEventListener('click', () => copyText(resultText.textContent, copyResultBtn));

  // ── RECEIVE ────────────────────────────────────────────────────────────────

  // Parse Spruchkopf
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
      headerError.textContent = (window._i18n && window._i18n('funk-error-header')) || 'Invalid header. Expected: HHMM LENGTH = GRUND IND =';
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
    // Accepts: "2220 167 = qwe ewg =" or "2220 167 = QWE EWG ="
    const m = s.match(/^(\d{3,4})\s+(\d+)\s*=\s*([A-Za-z]{3})\s+([A-Za-z]{3})\s*=\s*$/);
    if (!m) return null;
    return { time: m[1], length: m[2], grund: m[3], indicator: m[4] };
  }

  // Recover Spruchschlüssel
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
      // Store for decrypt step
      spruchkeyRow.dataset.spruchkey = spruchKey;
    } catch(e) {
      recoverError.textContent = e.message;
    }
  });

  // Kenngruppe check
  recvKenn.addEventListener('input', () => {
    kennCheckRow.style.display = 'none';
    const val = recvKenn.value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (val.length === 5) {
      // Ignore first 2 filler letters, sort remaining 3
      const three  = val.slice(2);
      const sorted = three.split('').sort().join('');
      kennCheckVal.textContent = sorted;
      kennCheckRow.style.display = '';
    }
  });

  // Decrypt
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

  // ── Init ───────────────────────────────────────────────────────────────────
  initTime();

})();
