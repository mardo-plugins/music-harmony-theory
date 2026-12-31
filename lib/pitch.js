// Moving one fifth advances four letter steps and seven semitones.
// A sharp moves seven fifths without changing the letter.
const letters = "CDEFGAB";
const natural = [0, 2, 4, 5, 7, 9, 11];
const fifths = [0, 2, 4, -1, 1, 3, 5];
export const mod = (n, base) => n - Math.floor(n / base) * base;

export function accidental(n) {
  if (!Number.isInteger(n) || Math.abs(n) > 64) throw Error("Excessive alteration");
  return n < 0 ? "b".repeat(-n) : "#".repeat(n);
}
function checkMidi(n) {
  if (!Number.isInteger(n) || n < 0 || n > 127) throw Error("MIDI must be 0–127");
  return n;
}
export function fromFifths(f, octave = null) {
  if (!Number.isInteger(f) || (octave !== null && !Number.isInteger(octave))) throw Error("Invalid pitch");
  const i = mod(f * 4, 7);
  const alter = (f - fifths[i]) / 7;
  const name = letters[i] + accidental(alter);
  const midi = octave === null ? null : checkMidi((octave + 1) * 12 + natural[i] + alter);
  return {letter: letters[i], alter, fifths: f, pc: mod(7 * f, 12), name, octave, midi,
    text: name + (octave === null ? "" : octave)};
}

export function fromMidi(n, flats = false) {
  checkMidi(n);
  const min = flats ? -6 : -1;
  return fromFifths(mod(n * 7 - min, 12) + min, Math.floor(n / 12) - 1);
}

export function normalize(value) {
  return value.replace(/♯/g, "#").replace(/♭/g, "b").replace(/𝄪/g, "##").replace(/𝄫/g, "bb")
    .replace(/[′’]/g, "'").replace(/″/g, "''").replace(/͵/g, ",");
}
function spelling(letter, sign, octave) {
  const alter = sign === "x" ? 2 : sign.startsWith("b") ? -sign.length : sign.length;
  return fromFifths(fifths[letters.indexOf(letter.toUpperCase())] + 7 * alter, octave);
}
export function parseHelmholtz(value) {
  const m = /^([A-Ga-g])(#{1,12}|b{1,12}|x)?([,']*)$/.exec(normalize(value));
  if (!m) throw Error("Invalid Helmholtz pitch");
  const lower = m[1] === m[1].toLowerCase();
  if (m[3].includes(lower ? "," : "'")) throw Error("Check Helmholtz register marks");
  return spelling(m[1], m[2] || "", lower ? 3 + m[3].length : 2 - m[3].length);
}
export function pitch(value) {
  if (typeof value === "object" && value && Number.isInteger(value.fifths)) return value;
  if (typeof value === "number") return fromMidi(value);
  if (typeof value !== "string") throw Error("Expected a pitch");
  if (/^\d{1,3}$/.test(value)) return fromMidi(Number(value));
  if (value.startsWith("helm:")) return parseHelmholtz(value.slice(5));
  const m = /^([A-G])(#{1,12}|b{1,12}|x)?(-?\d{1,2})?$/.exec(normalize(value));
  if (!m) return parseHelmholtz(value);
  return spelling(m[1], m[2] || "", m[3] === undefined ? null : Number(m[3]));
}
// Keep track of numeric input when spelling affects harmonic analysis.
// The sharp-based display name from fromMidi is not a written accidental.
export function inputPitch(value) {
  const note = pitch(value);
  return typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))
    ? {...note, unspelled: true} : note;
}
export function pitchClass(value) {
  const p = pitch(value);
  if (p.octave !== null) throw Error("Use a pitch class such as C# or Db");
  return p;
}
export function absolute(value) {
  const p = pitch(value);
  if (p.octave === null) throw Error("Supply an octave, MIDI note or Helmholtz pitch");
  return p;
}
export function helmholtz(value) {
  const {letter, alter, octave} = absolute(value);
  return (octave >= 3 ? letter.toLowerCase() : letter) + accidental(alter) +
    (octave >= 3 ? "'".repeat(octave - 3) : ",".repeat(2 - octave));
}

function perfect(steps) { return [0, 3, 4].includes(steps % 7); }
function baseline(steps) { return natural[steps % 7] + 12 * Math.floor(steps / 7); }

export function intervalSize(symbol) {
  const m = /^(-?)(P|M|m|A{1,64}|d{1,64})([1-9]\d?)$/.exec(symbol);
  if (!m) throw Error("Expected an interval such as M3, -m7 or A4");
  const steps = Number(m[3]) - 1, q = m[2];
  const sign = m[1] ? -1 : 1;
  if (q === "P" && !perfect(steps) || (q === "M" || q === "m") && perfect(steps)) {
    throw Error("Interval quality does not fit its degree");
  }
  let delta = 0;
  if (q === "m") delta = -1;
  if (q[0] === "A") delta = q.length;
  if (q[0] === "d") delta = -q.length - (perfect(steps) ? 0 : 1);
  return {steps: sign * steps, semitones: sign * (baseline(steps) + delta)};
}

export function transpose(value, symbol) {
  const p = pitch(value);
  const {steps, semitones} = intervalSize(symbol);
  const octave = p.octave === null ? null : p.octave + Math.floor((letters.indexOf(p.letter) + steps) / 7);
  return fromFifths(p.fifths + 7 * semitones - 12 * steps, octave);
}

export function interval(a, b) {
  const p = pitch(a), q = pitch(b);
  if ((p.octave === null) !== (q.octave === null)) throw Error("Use two pitch classes or two absolute notes");
  let staff = letters.indexOf(q.letter) - letters.indexOf(p.letter);
  if (p.octave === null) staff = mod(staff, 7);
  else staff += 7 * (q.octave - p.octave);
  const down = staff < 0 || (staff === 0 && p.midi !== null && q.midi < p.midi);
  const steps = Math.abs(staff);
  const semitones = (q.fifths - p.fifths + 12 * staff) / 7 * (down ? -1 : 1);
  const delta = semitones - baseline(steps);
  let quality = perfect(steps) ? "P" : "M";
  if (delta > 0) quality = "A".repeat(delta);
  if (delta < 0) quality = !perfect(steps) && delta === -1 ? "m" :
    "d".repeat(-delta - (perfect(steps) ? 0 : 1));
  return (down ? "-" : "") + quality + (steps + 1);
}

export function frequency(value, concert = 440) {
  const n = absolute(value).midi;
  if (!Number.isFinite(concert) || concert < 1 || concert > 20000) throw Error("A4 must be 1–20000 Hz");
  // Compute one mantissa per pitch class, then scale by an exact power of two.
  return concert * 2 ** (mod(n - 69, 12) / 12) * 2 ** Math.floor((n - 69) / 12);
}
export function cents(f1, f2) {
  if (!(f1 > 0 && f2 > 0 && Number.isFinite(f1) && Number.isFinite(f2))) throw Error("Invalid frequencies");
  return 1200 * Math.log2(f1 / f2);
}

export function tuning(anchor, target, concert = 440) {
  const root = absolute(anchor), note = absolute(target);
  const base = frequency(root, concert), reference = frequency(note, concert);
  const f = note.fifths - root.fifths;
  const octave = (note.midi - root.midi - 7 * f) / 12;
  const pythagorean = (3 / 2) ** f * 2 ** octave;
  // The 5-limit lattice selects fifths −1..2, replacing four fifths
  // by a pure major third (plus two octaves) per syntonic comma.
  const ratios = [
    ["12-TET", reference / base],
    ["5-limit just", pythagorean * (80 / 81) ** Math.floor((f + 1) / 4)],
    ["Pythagorean", pythagorean],
    ["¼-comma meantone", 5 ** (f / 4) * 2 ** octave]
  ];
  return ratios.map(([system, ratio], index) => {
    const hz = index === 0 ? reference : base * ratio;
    return {system, ratio, hz, cents: cents(hz, reference)};
  });
}
