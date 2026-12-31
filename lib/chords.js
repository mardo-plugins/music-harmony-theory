import {absolute, normalize, inputPitch, fromMidi, pitchClass, transpose, intervalSize, mod} from "./pitch.js";

const degree = i => Number(i.slice(1));
const base = ["", "P1", "M2", "M3", "P4", "P5", "M6", "m7", "", "M9", "", "P11", "", "M13"];
function modified(n, sign) {
  if (!sign) return base[n];
  if (sign === "#") return "A" + n;
  return ([4, 5, 11].includes(n) ? "d" : "m") + n;
}

// Added seconds, omitted fifths and multiple alterations can all move a
// note's array index without changing the function of the bass.
function inversionOf(intervals, index) {
  if (index < 0) return -1;
  const d = degree(intervals[index]);
  if (d === 1) return 0;
  if (d === 3) return 1;
  if (d === 5) return 2;
  if (d === 7) return 3;
  if ((d === 2 || d === 4) && !intervals.some(i => degree(i) === 3)) return 1;
  return -1;
}

export function parseChord(symbol) {
  if (typeof symbol !== "string" || symbol.length > 80) throw Error("Invalid chord symbol");
  const spelling = normalize(symbol).replace(/Δ/g, "maj").replace(/6\/9/g, "6add9");
  const m = /^([A-G](?:#{1,4}|b{1,4}|x)?)([^/]*)(?:\/([A-G](?:#{1,4}|b{1,4}|x)?))?$/.exec(spelling);
  if (!m) throw Error("Invalid chord symbol");
  const root = pitchClass(m[1]), bass = pitchClass(m[3] || root.name);
  let tail = m[2];
  const quality = /^(maj|min|dim|aug|ø|°|o|M|m|-|\+)/.exec(tail)?.[0] || "";
  tail = tail.slice(quality.length);
  const minor = ["min", "m", "-"].includes(quality);
  const diminished = ["dim", "°", "o"].includes(quality);
  const augmented = ["aug", "+"].includes(quality);
  const half = quality === "ø";
  let major7 = quality === "maj" || quality === "M";
  if (minor && /^(?:maj|Maj|M)/.test(tail)) {
    major7 = true;
    tail = tail.replace(/^(?:maj|Maj|M)/, "");
  }
  const ext = /^(13|11|9|7|6|5)/.exec(tail)?.[0] || "";
  const n = Number(ext);
  tail = tail.slice(ext.length);
  let intervals = ["P1", minor || half || diminished ? "m3" : "M3",
    half || diminished ? "d5" : augmented ? "A5" : "P5"];
  if (n === 5) intervals.splice(1, 1);
  if (n === 6) intervals.push("M6");
  if (n >= 7 || half) intervals.push(major7 ? "M7" : diminished ? "d7" : "m7");
  if (n >= 9) intervals.push("M9");
  if (n >= 11) intervals.push("P11");
  if (n === 13) intervals.push("M13");
  const changed = new Set();
  function omit(d) { intervals = intervals.filter(i => degree(i) !== d); }
  // Each token consumes at least two characters. Unparsed suffixes are errors.
  while (tail) {
    const part = /^(sus[24]?|alt|(?:add|no|omit)?[b#]?(?:13|11|9|7|6|5|4|3|2))/.exec(tail)?.[0];
    if (!part) throw Error("Unrecognized chord suffix " + tail);
    tail = tail.slice(part.length);
    if (part.startsWith("sus")) {
      omit(3);
      intervals.push(part === "sus2" ? "M2" : "P4");
    } else if (part === "alt") {
      if (!intervals.includes("M3")) throw Error("alt requires a major third");
      omit(5); omit(7); omit(9); omit(11);
      intervals.push("m7", "d5", "A5", "m9", "A9");
    } else {
      const [, action, sign, digit] = /^(add|no|omit)?([b#]?)(\d+)$/.exec(part);
      const d = Number(digit);
      if (action === "no" || action === "omit") { omit(d); continue; }
      if (!action && !sign) throw Error("Expected an alteration or add");
      if (!action && !changed.has(d)) omit(d);
      changed.add(d);
      intervals.push(modified(d, sign));
    }
  }
  intervals = Array.from(new Set(intervals)).sort((a, b) => degree(a) - degree(b));
  const notes = intervals.map(i => transpose(root, i).name);
  const inversion = inversionOf(intervals, notes.indexOf(bass.name));
  const dominant = intervals.includes("M3") && intervals.includes("m7");
  return {symbol, root: root.name, bass: bass.name, intervals, notes, inversion, dominant,
    quality: intervals.includes("m3") ? intervals.includes("d5") ?
      intervals.includes("m7") ? "half-diminished" : "diminished" : "minor" :
      intervals.includes("M3") ? intervals.includes("A5") && !dominant ? "augmented" : "major" :
      intervals.includes("P5") && intervals.length === 2 ? "power" :
      intervals.includes("P4") || intervals.includes("M2") ? "suspended" : "incomplete"};
}

// Candidate masks ignore octave doublings. Spelled matches outrank enharmonic
// equivalents, then bass-root matches disambiguate e.g. C6 versus Am7/C.
const templates = ["", "m", "dim", "aug", "sus4", "sus2", "5", "7", "maj7", "m7", "mMaj7",
  "dim7", "m7b5", "6", "m6", "add9", "madd9", "9", "maj9", "m9", "11", "m11", "13",
  "maj13", "maj9#11", "maj7#11", "7sus4", "7sus2", "7b5", "7#5", "7b9", "7#9", "7#11",
  "7b13", "7#9b13", "7b9b13", "7alt", "13alt", "6/9"];
const byMask = new Map();
for (const suffix of templates) {
  const chord = parseChord("C" + suffix);
  let mask = 0;
  for (const i of chord.intervals) mask |= 1 << mod(intervalSize(i).semitones, 12);
  if (!byMask.has(mask)) byMask.set(mask, []);
  byMask.get(mask).push(suffix);
}
export function identify(values) {
  if (!Array.isArray(values) || values.length < 2 || values.length > 32) throw Error("Supply 2–32 notes");
  const tones = values.map(inputPitch);
  const hasOctave = tones[0].midi !== null;
  if (hasOctave) tones.forEach(absolute);
  else tones.forEach(pitchClass);
  if (hasOctave) tones.sort((a, b) => a.midi - b.midi);
  const low = tones[0], candidates = [], roots = new Set();
  for (const t of tones) {
    roots.add(t.name);
    if (t.unspelled) roots.add(fromMidi(t.midi, true).name);
  }
  for (const name of roots) {
    const root = pitchClass(name);
    let mask = 0;
    for (const t of tones) mask |= 1 << mod(t.pc - root.pc, 12);
    for (const suffix of byMask.get(mask) || []) {
      // MIDI gives no preference to D# over Eb. Spell a numeric bass from
      // the proposed chord and prefer fewer accidentals among tied readings.
      const shape = parseChord(name + suffix);
      const bass = low.unspelled ? shape.notes.find(n => pitchClass(n).pc === low.pc) : low.name;
      const chord = name === bass ? shape : parseChord(shape.symbol + "/" + bass);
      const matches = tones.filter(t => !t.unspelled && chord.notes.includes(t.name)).length;
      const accidentals = chord.notes.reduce((sum, n) => sum + n.length - 1, 0);
      candidates.push({chord, score: matches * 2 + Number(name === bass), accidentals});
    }
  }
  if (!candidates.length) throw Error("No complete voicing matched the chord library");
  candidates.sort((a, b) => b.score - a.score || a.accidentals - b.accidentals);
  return {...candidates[0].chord, alternatives: candidates.slice(1).map(c => c.chord.symbol)};
}
