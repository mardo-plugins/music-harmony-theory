import {inputPitch, pitchClass, absolute, transpose, interval} from "./pitch.js";
import {parseChord} from "./chords.js";
import {scale} from "./scales.js";

const romans = ["I", "II", "III", "IV", "V", "VI", "VII"];
const minorKeys = ["aeolian", "melodic-minor", "harmonic-minor"];

export function keyOf(tonic, mode = "major") {
  const key = scale(tonic, mode);
  if (key.notes.length !== 7) throw Error("Choose a seven-degree key");
  const minor = minorKeys.includes(key.mode);
  const degrees = key.notes.map((name, i) => {
    const third = key.notes[(i + 2) % 7];
    const fifth = key.notes[(i + 4) % 7];
    const lower = interval(name, third) === "m3";
    const span = interval(name, fifth);
    return {name, label: (lower ? romans[i].toLowerCase() : romans[i]) +
      (span === "d5" ? "°" : span === "A5" ? "+" : "")};
  });
  return {...key, minor, degrees};
}

function figures(chord) {
  const has7 = chord.intervals.some(i => i.endsWith("7"));
  const inv = chord.inversion;
  if (chord.quality === "power") return "5" + (inv === 0 ? "" : "/" + chord.bass);
  const modifier = chord.quality === "suspended" ? (chord.intervals.includes("P4") ? "sus4" : "sus2") :
    chord.quality === "incomplete" ? "(no3)" : "";
  const bass = inv < 0 ? "/" + chord.bass : "";
  if (has7) {
    if (inv > 0) return ["", "65", "43", "42"][inv] + modifier;
    const size = chord.intervals.includes("M13") ? "13" : chord.intervals.includes("P11") ? "11" :
      chord.intervals.includes("M9") ? "9" : "7";
    return (chord.intervals.includes("M7") ? "maj" : "") + size + modifier + bass;
  }
  let figure = inv > 0 ? ["", "6", "64"][inv] : "";
  if (chord.intervals.includes("M6")) figure += chord.intervals.includes("M9") ? "(6/9)" : "(add6)";
  else if (chord.intervals.includes("M9")) figure += "(add9)";
  return figure + modifier + bass;
}
function functionName(i) {
  return ["tonic", "predominant", "tonic", "predominant", "dominant", "tonic", "dominant"][i];
}

export function roman(chord, key, next = null) {
  if (typeof chord === "string") chord = parseChord(chord);
  if (typeof next === "string") next = parseChord(next);
  const root = pitchClass(chord.root);
  const degree = key.notes.findIndex(s => s[0] === root.letter);
  const offset = root.alter - pitchClass(key.notes[degree]).alter;
  const alteration = offset < 0 ? "b".repeat(-offset) : "#".repeat(offset);
  const majorTriad = chord.intervals.join(" ") === "P1 M3 P5";
  const lower = ["minor", "diminished", "half-diminished"].includes(chord.quality);
  const suffix = {"diminished": "°", "half-diminished": "ø", augmented: "+"}[chord.quality] || "";
  const figure = figures(chord);
  const numeral = lower ? romans[degree].toLowerCase() : romans[degree];
  let label = alteration + numeral + suffix + figure;
  const diatonic = chord.notes.every(n => key.notes.includes(n)) && key.notes.includes(chord.bass);
  let role = diatonic ? functionName(degree) : "chromatic";
  const tonic = key.tonic;
  const dominantRoot = transpose(tonic, "P5").name;
  const primary = root.name === dominantRoot && chord.quality === "major";
  const leading = root.name === transpose(tonic, "M7").name && (suffix === "°" || suffix === "ø");
  const dominantOf = key.degrees.find(d => transpose(d.name, "P5").name === root.name);
  const substitute = key.degrees.find(d => transpose(d.name, "m2").pc === root.pc &&
    (next ? next.root === d.name : d.name === tonic));

  if (primary) role = "dominant";
  else if (chord.dominant && substitute && !diatonic) {
    label = "subV" + figure + (substitute.name === tonic ? "" : "/" + substitute.label);
    role = "tritone substitution";
  } else if (root.name === transpose(tonic, "m2").name && chord.inversion === 1 && majorTriad) {
    label = "bII6";
    role = "Neapolitan";
  } else if (leading) {
    label = "vii" + suffix + figure;
    role = "dominant";
  } else if (!diatonic && dominantOf && dominantOf.name !== tonic &&
      (chord.dominant || (majorTriad && next && next.root === dominantOf.name))) {
    const destination = dominantOf.name === dominantRoot && next?.quality === "major" &&
      next.root === dominantRoot ? "V" : dominantOf.label;
    label = "V" + figure + "/" + destination;
    role = "secondary dominant";
  } else if (!diatonic) {
    // A diatonic collection occupies seven consecutive positions on the
    // line of fifths. Include the tonic to restrict this to parallel modes.
    const positions = [tonic, chord.bass, ...chord.notes].map(n => pitchClass(n).fifths);
    const borrowed = Math.max(...positions) - Math.min(...positions) <= 6;
    if (borrowed) role = "modal mixture";
  }
  return {symbol: chord.symbol, label, role, diatonic, degree: degree + 1, inversion: chord.inversion};
}

function cadence(chords, key, soprano) {
  if (chords.length < 2) return null;
  const a = chords[chords.length - 2], b = chords[chords.length - 1];
  const v = transpose(key.tonic, "P5").name;
  const iv = transpose(key.tonic, "P4").name;
  const leading = transpose(key.tonic, "M7").name;
  const authentic = a.root === v && a.quality === "major";
  const tonic = b.root === key.tonic && ["major", "minor"].includes(b.quality);
  if (b.root === v && b.quality === "major") return "HC";
  if (tonic && a.root === iv) return "Plagal";
  if (authentic && [transpose(key.tonic, "M6").name, transpose(key.tonic, "m6").name].includes(b.root)) {
    return "Deceptive";
  }
  if (tonic && a.root === leading && ["diminished", "half-diminished"].includes(a.quality)) return "IAC";
  if (tonic && authentic) {
    if (a.inversion !== 0 || b.inversion !== 0) return "IAC";
    if (soprano === null) return "PAC/IAC";
    return soprano === key.tonic ? "PAC" : "IAC";
  }
  return null;
}

export function analyze(symbols, key, soprano = null) {
  if (!Array.isArray(symbols) || !symbols.length || symbols.length > 32) throw Error("Use 1–32 chord symbols");
  const chords = symbols.map(parseChord);
  if (soprano !== null) {
    const note = inputPitch(soprano);
    soprano = chords[chords.length - 1].notes.find(name => matches(note, pitchClass(name)));
    if (!soprano) throw Error("The final soprano must be a member of the final chord");
  }
  return {analysis: chords.map((chord, i) => roman(chord, key, chords[i + 1])),
    cadence: cadence(chords, key, soprano)};
}

const voices = "SATB";
function matches(note, target) {
  return note.unspelled ? note.pc === target.pc : note.name === target.name;
}
function perfectClass(hi, lo) {
  if (hi.unspelled || lo.unspelled) {
    const span = Math.abs(hi.midi - lo.midi) % 12;
    return span === 0 ? 8 : span === 7 ? 5 : 0;
  }
  const value = interval(lo, hi);
  const match = /^-?P(\d+)$/.exec(value);
  if (!match) return 0;
  const degree = (Number(match[1]) - 1) % 7;
  return degree === 0 ? 8 : degree === 4 ? 5 : 0;
}
function leaps(a, b) {
  if (a.unspelled || b.unspelled) return Math.abs(b.midi - a.midi) > 2;
  return Number(interval(a, b).match(/\d+$/)[0]) > 2;
}
export function audit(sonorities, key) {
  if (!Array.isArray(sonorities) || !sonorities.length || sonorities.length > 64) throw Error("Use 1–64 SATB columns");
  const issues = [];
  const tonic = pitchClass(key.tonic), leading = transpose(tonic, "M7");
  let prev;
  sonorities.forEach((notes, t) => {
    if (notes.length !== 4) throw Error("Each SATB column needs four absolute pitches");
    const curr = notes.map(value => absolute(inputPitch(value)));
    function flag(type, i, j) {
      issues.push({type, column: t + 1, voices: voices[i] + (j === undefined ? "" : voices[j])});
    }
    for (let i = 0; i < 4; i++) {
      if (i < 3 && curr[i].midi < curr[i + 1].midi) flag("crossing", i, i + 1);
      if (!prev) continue;
      if (i < 3 && (curr[i].midi < prev[i + 1].midi || curr[i + 1].midi > prev[i].midi)) {
        flag("overlap", i, i + 1);
      }
      const step = curr[i].midi - prev[i].midi;
      if (matches(prev[i], leading) && !(step === 1 && matches(curr[i], tonic))) {
        flag("unresolved leading tone", i);
      }
      if (!step) continue;
      for (let j = i + 1; j < 4; j++) {
        if (step * (curr[j].midi - prev[j].midi) <= 0) continue;
        const arrival = perfectClass(curr[i], curr[j]);
        if (!arrival) continue;
        if (arrival === perfectClass(prev[i], prev[j])) {
          flag(arrival === 5 ? "parallel fifths" : "parallel octaves", i, j);
        } else if (i === 0 && j === 3 && leaps(prev[i], curr[i])) {
          // Direct (hidden) perfect intervals concern leaping outer voices.
          flag(arrival === 5 ? "direct fifths" : "direct octaves", i, j);
        }
      }
    }
    prev = curr;
  });
  return issues;
}
