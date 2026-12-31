import {absolute, helmholtz, pitch, frequency, transpose, interval, tuning} from "./pitch.js";
import {scale} from "./scales.js";
import {identify, parseChord} from "./chords.js";
import {analyze, keyOf, audit} from "./harmony.js";
import {keyboard, circleOfFifths} from "./diagrams.js";
import {arity, row, table, report} from "./preview.js";

function collection(args) {
  arity(args, 1, 4);
  return scale(args[0], args.slice(1).join(" ") || "major");
}
function describe(s) {
  const title = s.tonic + " " + s.mode;
  let out = row(title, s.notes.join("  ·  ")) + row("Degrees", s.intervals.join("  ·  "));
  if (s.signature) {
    out += row("Signature", (s.signature.notes.join("  ") || "No accidentals") +
      "  ·  " + s.relative.major + " major / " + s.relative.minor + " minor") +
      row("Parallel keys", s.parallel.major + " / " + s.parallel.minor);
  } else out += row("Signature", "Symmetric collection · no unique signature");
  return out;
}
function chordRow(chord) {
  const inversion = ["root position", "first inversion", "second inversion", "third inversion"][chord.inversion] ||
    "bass " + chord.bass;
  return row(chord.symbol, chord.notes.join(" · ") + "  /  " + inversion) +
    row("Intervals", chord.intervals.join(" · ")) +
    (chord.alternatives?.length ? row("Also fits", chord.alternatives.join(" · ")) : "");
}
function splitBars(args) {
  return args.join(" ").split("|").map(group => {
    if (!group.trim()) throw Error("Empty group between bars");
    return group.trim().split(" ");
  });
}
export function renderHarmony(source, budget = {charts: 4, lines: 96}) {
  let key = keyOf("C"), concert = 440, progression = [];
  return report(source, "Harmony & Theory", "Pitch studio", "key C major", (cmd, args) => {
    if (--budget.lines < 0) throw Error("Limit of 96 report lines per note");
    switch (cmd) {
      case "concert": {
        arity(args, 1);
        const a = Number(args[0]);
        frequency(69, a);
        concert = a;
        return row("Concert pitch", "A4 = " + a + " Hz");
      }
      case "key": {
        arity(args, 1, 4);
        key = keyOf(args[0], args.slice(1).join(" ") || "major");
        progression = [];
        return describe(key);
      }
      case "scale": return describe(collection(args));
      case "pitch": {
        arity(args, 1, 12);
        return table("Pitches · A4 at " + concert + " Hz", ["Pitch", "Helmholtz", "MIDI", "Hz"], args.map(value => {
          const note = absolute(value);
          return [note.text, helmholtz(note), note.midi, frequency(note, concert).toFixed(4)];
        }));
      }
      case "interval": {
        arity(args, 2);
        return row(args.join(" → "), interval(...args));
      }
      case "transpose": {
        arity(args, 2);
        return row(pitch(args[0]).text + "  /  " + args[1], transpose(...args).text);
      }
      case "tune": {
        arity(args, 2);
        return table(args.join(" → ") + "  ·  A4 at " + concert + " Hz", ["Temperament", "Ratio", "Hz", "Δ cents"],
          tuning(args[0], args[1], concert).map(v => [v.system, v.ratio.toFixed(6), v.hz.toFixed(4), v.cents.toFixed(3)]));
      }
      case "chord": {
        arity(args, 1, 12);
        return args.map(s => chordRow(parseChord(s))).join("");
      }
      case "identify": return chordRow(identify(args));
      case "progression": {
        const bars = splitBars(args);
        arity(bars, 1, 2);
        if (bars[1]) arity(bars[1], 1);
        budget.chords = (budget.chords ?? 1024) - bars[0].length;
        if (budget.chords < 0) throw Error("Limit of 1024 progression chords per note");
        const result = analyze(bars[0], key, bars[1]?.[0] || null);
        progression = bars[0];
        return table(key.tonic + " " + key.mode, ["Chord", "Roman", "Function"],
          result.analysis.map(c => [c.symbol, c.label, c.role])) +
          (result.cadence ? row("Cadence", result.cadence) : "");
      }
      case "satb": {
        const bars = splitBars(args);
        arity(bars, 1, 16);
        const issues = audit(bars, key);
        if (!issues.length) return row("SATB", "No violations in " + bars.length + " columns");
        const grouped = [];
        bars.forEach((_, i) => {
          const messages = issues.filter(f => f.column === i + 1).map(f => f.voices + " · " + f.type);
          if (messages.length) grouped.push([i + 1, messages.join(" / ")]);
        });
        return table("SATB · " + issues.length + " findings", ["Column", "Voices & finding"], grouped);
      }
      case "circle": {
        if (--budget.charts < 0) throw Error("Limit of four charts per note");
        return circleOfFifths(key, args.length ? args : progression);
      }
      case "keyboard": {
        if (--budget.charts < 0) throw Error("Limit of four charts per note");
        if (!args.length) return keyboard(key);
        if (args[0] === "scale") return keyboard(collection(args.slice(1)));
        if (args[0] === "chord" && args.length === 2) return keyboard(parseChord(args[1]));
        throw Error("Use keyboard, keyboard scale … or keyboard chord …");
      }
      default: throw Error("Unknown instruction " + cmd);
    }
  });
}
