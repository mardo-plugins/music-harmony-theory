import {fromFifths, pitchClass, transpose, accidental} from "./pitch.js";

// Second column is the distance to the relative major key signature.
// Named asymmetric scales use a conventional parent signature.
const library = {
  ionian: ["P1 M2 M3 P4 P5 M6 M7", 0],
  dorian: ["P1 M2 m3 P4 P5 M6 m7", -2],
  phrygian: ["P1 m2 m3 P4 P5 m6 m7", -4],
  lydian: ["P1 M2 M3 A4 P5 M6 M7", 1],
  mixolydian: ["P1 M2 M3 P4 P5 M6 m7", -1],
  aeolian: ["P1 M2 m3 P4 P5 m6 m7", -3],
  locrian: ["P1 m2 m3 P4 d5 m6 m7", -5],
  "harmonic-minor": ["P1 M2 m3 P4 P5 m6 M7", -3],
  "melodic-minor": ["P1 M2 m3 P4 P5 M6 M7", -3],
  "major-pentatonic": ["P1 M2 M3 P5 M6", 0],
  "minor-pentatonic": ["P1 m3 P4 P5 m7", -3],
  blues: ["P1 m3 P4 d5 P5 m7", -3],
  "whole-tone": ["P1 M2 M3 A4 A5 A6", null],
  "diminished-octatonic": ["P1 M2 m3 P4 d5 m6 M6 M7", null],
  "half-whole": ["P1 m2 A2 M3 A4 P5 M6 m7", null],
  "double-harmonic": ["P1 m2 M3 P4 P5 m6 M7", 0]
};
const aliases = new Map([["major", "ionian"], ["minor", "aeolian"], ["natural-minor", "aeolian"],
  ["octatonic", "diminished-octatonic"], ["whole-half", "diminished-octatonic"]]);
export const scaleNames = Object.keys(library);

function signature(count) {
  const order = count < 0 ? "BEADGCF" : "FCGDAEB";
  const notes = [];
  for (let i = 0; i < Math.min(7, Math.abs(count)); i++) {
    const size = Math.ceil((Math.abs(count) - i) / 7);
    notes.push(order[i] + accidental(Math.sign(count) * size));
  }
  return {count, notes};
}

export function scale(tonic, name = "major") {
  const root = pitchClass(tonic);
  const key = name.toLowerCase().trim().replace(/\s+/g, "-");
  const mode = aliases.get(key) || key;
  if (!scaleNames.includes(mode)) throw Error("Unknown scale or mode");
  const [recipe, offset] = library[mode];
  const intervals = recipe.split(" ");
  const notes = intervals.map(i => transpose(root, i).name);
  const count = root.fifths + offset;
  return {tonic: root.name, mode, notes, intervals, signature: offset === null ? null : signature(count),
    relative: offset === null ? null : {major: fromFifths(count).name, minor: fromFifths(count + 3).name},
    parallel: {major: root.name + " major", minor: root.name + " minor"}};
}
