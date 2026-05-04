'use strict';

const ROTORS = {
  'I':     { wiring: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notch: 'Q' },
  'II':    { wiring: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', notch: 'E' },
  'III':   { wiring: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', notch: 'V' },
  'IV':    { wiring: 'ESOVPZJAYQUIRHXLNFTGKDCMWB', notch: 'J' },
  'V':     { wiring: 'VZBRGITYUPSDNHLXAWMJQOFECK', notch: 'Z' },
  'Beta':  { wiring: 'LEYJVCNIXWPBQMDRTAKZGFUHOS', notch: null },
  'Gamma': { wiring: 'FSOKANUERHMBTIYCWLQPZXVGJD', notch: null },
};

const REFLECTORS = {
  'A':      'EJMZALYXVBWFCRQUONTSPIKHGD',
  'B':      'YRUHQSLDPXNGOKMIEBFZCWVJAT',
  'C':      'FVPJIAOYEDRZXWGCTKUQSBNMHL',
  'B-thin': 'ENKQAUYWJICOPBLMDXZVFTHRGS',
  'C-thin': 'RDOBJNTKVEHMLFCWZAXGYIPSUQ',
};

function mod26(n) {
  return ((n % 26) + 26) % 26;
}

function buildInverse(wiring) {
  const inv = new Array(26);
  for (let i = 0; i < 26; i++) {
    inv[wiring.charCodeAt(i) - 65] = i;
  }
  return inv;
}

function buildPlugboard(pairsString) {
  const map = {};
  for (let c = 0; c < 26; c++) map[c] = c;
  if (!pairsString || !pairsString.trim()) return map;
  const pairs = pairsString.trim().toUpperCase().split(/\s+/);
  for (const pair of pairs) {
    if (pair.length !== 2) continue;
    const a = pair.charCodeAt(0) - 65;
    const b = pair.charCodeAt(1) - 65;
    map[a] = b;
    map[b] = a;
  }
  return map;
}

function validatePlugboard(pairsString) {
  if (!pairsString || !pairsString.trim()) return null;
  const pairs = pairsString.trim().toUpperCase().split(/\s+/);
  const used = new Set();
  for (const pair of pairs) {
    if (!/^[A-Z]{2}$/.test(pair)) return { key: 'error-plug-invalid-pair', arg: pair };
    if (pair[0] === pair[1]) return { key: 'error-plug-self-pair', arg: pair[0] };
    if (used.has(pair[0]) || used.has(pair[1])) return { key: 'error-plug-duplicate', arg: pair };
    used.add(pair[0]);
    used.add(pair[1]);
  }
  if (pairs.length > 13) return { key: 'error-plug-too-many' };
  return null;
}

class Enigma {
  constructor(config) {
    // config: { model, rotors[], ringSettings[], startPositions[], plugboard (string), reflector }
    this.model = config.model || 'Enigma I';
    this.rotorNames = config.rotors.slice();
    this.ringSettings = config.ringSettings.map(r => typeof r === 'string' ? r.charCodeAt(0) - 65 : r);
    this.startPositions = config.startPositions.map(p => typeof p === 'string' ? p.charCodeAt(0) - 65 : p);
    this.positions = this.startPositions.slice();
    this.plugboardMap = buildPlugboard(config.plugboard);
    this.reflectorName = config.reflector;

    this._compileRotors();
  }

  _compileRotors() {
    this.fwdWirings = [];
    this.bwdWirings = [];
    this.notches = [];
    for (const name of this.rotorNames) {
      const r = ROTORS[name];
      if (!r) throw new Error(`Unbekannte Walze: ${name}`);
      const fwd = r.wiring.split('').map(c => c.charCodeAt(0) - 65);
      this.fwdWirings.push(fwd);
      this.bwdWirings.push(buildInverse(r.wiring));
      this.notches.push(r.notch ? r.notch.charCodeAt(0) - 65 : null);
    }
    const ref = REFLECTORS[this.reflectorName];
    if (!ref) throw new Error(`Unbekannte Umkehrwalze: ${this.reflectorName}`);
    this.reflectorWiring = ref.split('').map(c => c.charCodeAt(0) - 65);
  }

  reset() {
    this.positions = this.startPositions.slice();
  }

  // Save current live position as a named checkpoint
  saveCheckpoint() {
    this._checkpoint = this.positions.slice();
  }

  // Restore to the saved checkpoint (falls back to startPositions if none saved)
  resetToCheckpoint() {
    this.positions = (this._checkpoint || this.startPositions).slice();
  }

  getPositions() {
    return this.positions.map(p => String.fromCharCode(65 + p));
  }

  _stepRotors() {
    const n = this.positions.length;
    // For M4: index 0 = extra wheel (never steps), stepping happens on indices 1-3
    // For Enigma I: indices 0-2, stepping on 0-2
    const isM4 = this.model === 'M4';
    const rightIdx = n - 1;
    const midIdx = n - 2;
    const leftIdx = n - 3;

    const rightAtNotch = this.notches[rightIdx] !== null && this.positions[rightIdx] === this.notches[rightIdx];
    const midAtNotch = this.notches[midIdx] !== null && this.positions[midIdx] === this.notches[midIdx];

    // Double-stepping anomaly: middle steps if it's at its notch OR right is at its notch
    if (midAtNotch) {
      this.positions[midIdx] = mod26(this.positions[midIdx] + 1);
      if (!isM4) {
        this.positions[leftIdx] = mod26(this.positions[leftIdx] + 1);
      } else {
        // M4: leftIdx is index 1 (leftmost stepping rotor)
        this.positions[leftIdx] = mod26(this.positions[leftIdx] + 1);
      }
    } else if (rightAtNotch) {
      this.positions[midIdx] = mod26(this.positions[midIdx] + 1);
    }
    this.positions[rightIdx] = mod26(this.positions[rightIdx] + 1);
  }

  _encodeThrough(signal, rotorIdx, direction) {
    const pos = this.positions[rotorIdx];
    const ring = this.ringSettings[rotorIdx];
    const offset = mod26(pos - ring);

    if (direction === 'fwd') {
      const in_ = mod26(signal + offset);
      const out = this.fwdWirings[rotorIdx][in_];
      return mod26(out - offset);
    } else {
      const in_ = mod26(signal + offset);
      const out = this.bwdWirings[rotorIdx][in_];
      return mod26(out - offset);
    }
  }

  encodeChar(letter) {
    const upper = letter.toUpperCase();
    if (!/[A-Z]/.test(upper)) return letter; // pass non-alpha unchanged

    this._stepRotors();

    let signal = upper.charCodeAt(0) - 65;

    // Plugboard in
    signal = this.plugboardMap[signal];

    // Right to left through rotors
    for (let i = this.rotorNames.length - 1; i >= 0; i--) {
      signal = this._encodeThrough(signal, i, 'fwd');
    }

    // Reflector
    signal = this.reflectorWiring[signal];

    // Left to right back through rotors
    for (let i = 0; i < this.rotorNames.length; i++) {
      signal = this._encodeThrough(signal, i, 'bwd');
    }

    // Plugboard out
    signal = this.plugboardMap[signal];

    return String.fromCharCode(65 + signal);
  }

  encodeString(text) {
    return text.split('').map(c => this.encodeChar(c)).join('');
  }

  // Returns full intermediate path for the Analyse tab visualisation.
  encodeCharTrace(letter) {
    const upper = letter.toUpperCase();
    if (!/[A-Z]/.test(upper)) return null;

    const posBefore = this.positions.slice();
    this._stepRotors();
    const posAfter = this.positions.slice();
    const L = n => String.fromCharCode(65 + n);
    const stepped = posBefore.reduce((acc, p, i) => { if (p !== posAfter[i]) acc.push(i); return acc; }, []);

    const stages = [];
    let signal = upper.charCodeAt(0) - 65;

    // Plugboard in
    const plugInOut = this.plugboardMap[signal];
    stages.push({ id: 'plug-in', in: L(signal), out: L(plugInOut) });
    signal = plugInOut;

    // Forward pass: right to left (highest index → 0)
    for (let i = this.rotorNames.length - 1; i >= 0; i--) {
      const before = signal;
      signal = this._encodeThrough(signal, i, 'fwd');
      stages.push({ id: `r-fwd-${i}`, rotorIdx: i, name: this.rotorNames[i], pos: L(posAfter[i]), in: L(before), out: L(signal) });
    }

    // Reflector
    const refIn = signal;
    signal = this.reflectorWiring[signal];
    stages.push({ id: 'reflector', name: this.reflectorName, in: L(refIn), out: L(signal) });

    // Backward pass: left to right (0 → highest index)
    for (let i = 0; i < this.rotorNames.length; i++) {
      const before = signal;
      signal = this._encodeThrough(signal, i, 'bwd');
      stages.push({ id: `r-bwd-${i}`, rotorIdx: i, name: this.rotorNames[i], pos: L(posAfter[i]), in: L(before), out: L(signal) });
    }

    // Plugboard out
    const plugOutIn = signal;
    signal = this.plugboardMap[signal];
    stages.push({ id: 'plug-out', in: L(plugOutIn), out: L(signal) });

    return {
      input: upper,
      output: L(signal),
      stepped,
      posBefore: posBefore.map(L),
      posAfter:  posAfter.map(L),
      rotorNames: this.rotorNames.slice(),
      reflectorName: this.reflectorName,
      stages,
    };
  }
}

function exportConfig(config) {
  return JSON.stringify(config);
}

function importConfig(jsonString) {
  return JSON.parse(jsonString);
}
