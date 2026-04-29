# Enigma Simulator

A historically accurate, browser-based simulator of the German Enigma cipher machine — no server required, runs entirely from `index.html`.

## Features

- **Enigma I** (Wehrmacht / Luftwaffe) — 3 rotors (I–V), reflectors A/B/C
- **Enigma M4** (Kriegsmarine) — 4 rotors with Beta/Gamma extra wheel, thin reflectors B/C
- Historically accurate **double-stepping anomaly**
- **Plugboard** (Steckerbrett) with up to 13 letter pairs
- **Lampboard** with historical QWERTZUIO key layout
- **5-letter group** formatting (historical radio operator standard)
- **Key sheet export/import** — share settings between two participants via copy/paste
- **11 languages**: DE, EN, ES, FR, JA, PT-BR, PT-PT, RU, TR, FA (RTL), ZH
- Runs on `file://` — no web server needed

## Usage

Open `index.html` in any modern browser. No build step, no dependencies.

To exchange a message between two people:

1. Both agree on settings (rotors, ring settings, start positions, plugboard).
2. One person configures the machine, clicks **Apply Settings**, then **Export & Copy**.
3. The other person pastes the key text and clicks **Import & Apply**.
4. Both switch to the **Encode** tab. Type plaintext → read ciphertext. Send ciphertext → recipient types it in → reads plaintext back.

## Adding a language

1. Copy `languages/EN.json` to `languages/XX.json` and translate all string values.
2. Run the following to generate the browser-loadable JS file:
   ```
   node -e "const fs=require('fs'),d=JSON.parse(fs.readFileSync('languages/XX.json','utf8'));fs.writeFileSync('languages/XX.js','window.ENIGMA_LANG_XX='+JSON.stringify(d,null,2)+';');"
   ```
3. Add one line to `languages/manifest.js`:
   ```js
   { code: 'XX', name: 'Language Name' },
   ```
   For RTL languages add `"dir": "rtl"` to the JSON file.

## File structure

```
index.html          Main shell — tabs, cards, lampboard
enigma.js           Pure simulation core (Enigma class, rotors, reflectors)
ui.js               DOM logic — rotor slots, settings, encode area
i18n.js             Language engine — script-tag loader, dropdown, RTL
styles.css          Dark theme styles
languages/
  manifest.js       Lists available languages (file:// compatible)
  XX.json           Translation source (human-editable)
  XX.js             Browser-loadable version (generated from JSON)
```

## Historical notes

The Enigma was used by Nazi Germany during World War II. Its cryptanalysis by Polish mathematicians (Marian Rejewski, Jerzy Różycki, Henryk Zygalski) and later by Alan Turing's team at Bletchley Park (Operation Ultra) is considered one of the most significant intelligence achievements of the war.

The simulator implements all historically documented quirks:
- **Double-stepping anomaly**: the middle rotor steps twice when it is at its own notch
- **Ring settings**: offset between outer alphabet ring and inner wiring
- **Symmetry**: the same machine settings encrypt and decrypt — no separate mode needed
