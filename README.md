# Enigma Simulator

A historically accurate, browser-based simulator of the German Enigma cipher machine.

## Features

- **Enigma I** (Wehrmacht / Luftwaffe) — 3 rotors (I–V), reflectors A/B/C
- **Enigma M4** (Kriegsmarine) — 4 rotors with Beta/Gamma extra wheel, thin reflectors B-thin/C-thin
- Historically accurate **double-stepping anomaly**
- **Plugboard** (Steckerbrett) — click-to-pair grid with up to 13 letter pairs, colour-coded chips, reset button
- **Lampboard** with historical QWERTZUIO key layout
- **5-letter group** formatting (historical radio operator standard)
- **Schlüsselblatt** (key sheet) — generates a full month of daily settings; 7-word seed for deterministic restore; model/reflector encoded in seed so restore needs no extra input
- **Funkspruch** — guided send/receive workflow with Spruchschlüssel, Kenngruppe verification, and per-letter plaintext reference
- **27 languages**: AR, BN, CS, DA, DE, EN, ES, FA (RTL), FI, FR, HE (RTL), HI, HU, IT, JA, NL, NO, PL, PT-BR, PT-PT, RU, SV, TLH, TR, UR (RTL), VI, ZH
- Rotor swap: selecting an already-placed rotor swaps positions rather than blocking

## Running locally

The app uses `fetch()` for language files and the seed wordlist — it must be served over HTTP, not opened as `file://`.

```bash
# Any static file server works, e.g.:
npx serve .
# or
python -m http.server 3000
```

Then open `http://localhost:3000`.

## Basic workflow

1. Go to **Einstellungen** — configure rotors, rings, start positions, plugboard, then click **Einstellungen übernehmen**.
2. Go to **Textvorbereitung** — type your plaintext, apply formatting, confirm the text.
3. Go to **Funkspruch → Senden** — follow the wizard to encrypt letter by letter and produce a correctly formatted radio message.
4. The recipient goes to **Funkspruch → Empfangen** — enters the message header and ciphertext to verify and decrypt.

## Schlüsselblatt

The key sheet generates a full month of daily settings (rotors, rings, plugboard, Kenngruppen) from a **7-word seed phrase**. The seed encodes the machine model, reflector, and extra wheel — so restoring a sheet requires only the 7 words, no other configuration.

Workflow:
1. **Kopfzeile** — fill in unit name, direction, sheet number, copy number.
2. **Schlüsselblatt wiederherstellen** (collapsed by default) — paste a 7-word seed to recreate an existing sheet.
3. **Maschineneinstellungen** — choose model, reflector, month/year, language, then click **Schlüsselblatt erzeugen** to generate a new sheet.

## Adding a language

1. Copy `languages/EN.json` to `languages/XX.json` and translate all string values.
2. For RTL languages add `"dir": "rtl"` to the JSON.
3. Add an entry to `languages/manifest.json` (keep the array sorted by `code`):
   ```json
   { "code": "XX", "name": "Language Name" }
   ```

## File structure

```
index.html          Main shell — tabs, cards, data-i18n attributes
enigma.js           Pure simulation core (Enigma class, rotors, reflectors)
ui.js               DOM logic — rotor slots, settings, plugboard, encode area
keygen.js           Schlüsselblatt generation, 7-word seed encoding/restore
funkspruch.js       Funkspruch send/receive workflow
i18n.js             Language engine — fetch-based loader, dropdown, RTL toggle
theme.js            Theme switcher
styles.css          Dark theme styles
wordlist_seed.csv   1024-word German wordlist for seed phrases
languages/
  manifest.json     Lists available languages (sorted by code)
  XX.json           Translation source files (human-editable, loaded at runtime)
```

## Historical notes

The Enigma was used by Nazi Germany during World War II. Its cryptanalysis by Polish mathematicians (Marian Rejewski, Jerzy Różycki, Henryk Zygalski) and later by Alan Turing's team at Bletchley Park (Operation Ultra) is considered one of the most significant intelligence achievements of the war.

The simulator implements all historically documented quirks:
- **Double-stepping anomaly**: the middle rotor steps twice when it is at its own notch
- **Ring settings**: offset between outer alphabet ring and inner wiring
- **Symmetry**: the same settings encrypt and decrypt — no separate mode needed
