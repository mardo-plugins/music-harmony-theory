import {mod, fromFifths, pitchClass} from "./pitch.js";
import {parseChord} from "./chords.js";
import {escapeText} from "./preview.js";

const ink = "#152f3c", quiet = "#526b74", coral = "#ffad74", sea = "#196a6d";
function pretty(value) {
  return value.replace(/#/g, "♯").replace(/b/g, "♭");
}
function label(x, y, text, size, fill = ink, weight = 500, align = "middle") {
  return `<text x="${x}" y="${y}" text-anchor="${align}" fill="${fill}" font-size="${size}" font-weight="${weight}">${escapeText(text)}</text>`;
}
function sheet(w, h, title, desc) {
  return `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Helvetica Neue,Arial,Apple Symbols,Arial Unicode MS,sans-serif"><title>${escapeText(title)}</title><desc>${escapeText(desc)}</desc><rect width="${w}" height="${h}" rx="20" fill="#f7f5ec"/>`;
}
const round = n => Math.round(n * 100) / 100;
function point(i, r) {
  const angle = Math.PI * i / 6;
  return [round(340 + Math.sin(angle) * r), round(343 - Math.cos(angle) * r)];
}
function polar(i, r) { return point(i, r).join(" "); }
function wedge(i, inside, outside, color) {
  const a = i - 0.488, b = i + 0.488;
  const d = `M${polar(a, outside)} A${outside} ${outside} 0 0 1 ${polar(b, outside)} L${polar(b, inside)} A${inside} ${inside} 0 0 0 ${polar(a, inside)} Z`;
  return `<path d="${d}" fill="${color}"/>`;
}

export function circleOfFifths(key, progression = []) {
  if (progression.length > 32) throw Error("Use up to 32 chords");
  const signatures = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1];
  const trail = progression.map(symbol => {
    const chord = parseChord(symbol);
    const minor = chord.quality === "minor";
    const f = pitchClass(chord.root).fifths - (minor ? 3 : 0);
    const i = mod(f, 12);
    signatures[i] = f;
    return {i, minor};
  });
  const count = key.signature.count;
  const selected = mod(count, 12);
  signatures[selected] = count;
  const name = pretty(key.tonic) + " " + key.mode;
  let svg = sheet(680, 694, "Circle of fifths · " + name, "Major keys outside, relative minors inside. " + progression.join(" → "));
  svg += label(30, 36, "CIRCLE OF FIFTHS", 16, ink, 700, "start") +
    label(650, 36, "MAJOR  /  RELATIVE MINOR", 13, quiet, 500, "end");
  for (let i = 0; i < 12; i++) {
    const f = signatures[i];
    const major = pretty(fromFifths(f).name);
    const minor = pretty(fromFifths(f + 3).name) + "m";
    for (const inner of [false, true]) {
      const active = selected === i && inner === key.minor;
      const inTrail = trail.some(t => t.i === i && t.minor === inner);
      const bg = active ? coral : inTrail ? sea : inner ? "#d9e6df" : ink;
      const fg = active ? ink : inTrail || !inner ? "#ffffff" : ink;
      const [x, y] = point(i, inner ? 190 : 255);
      const title = inner ? minor : major;
      svg += `<g><title>${escapeText(title)}</title>` +
        wedge(i, inner ? 161 : 224, inner ? 220 : 289, bg) +
        label(x, y + 7, title, title.length > 4 ? 15 : inner ? 21 : 25, fg, 600) + "</g>";
    }
    const [x, y] = point(i, 302);
    svg += label(x, y + 4, f ? Math.abs(f) + (f > 0 ? "♯" : "♭") : "0", 13, quiet);
  }
  svg += '<circle cx="340" cy="343" r="138" stroke="#bccbc4" stroke-dasharray="2 6" fill="none"/>';
  for (let j = 1; j < trail.length; j++) {
    const a = trail[j - 1].i, b = trail[j].i;
    if (a === b) continue;
    const delta = mod(b - a + 6, 12) - 6;
    const r = 125 + (j % 3) * 9;
    const end = a + delta;
    const side = end - Math.sign(delta) * 0.14;
    const out = r + 1.7, inside = r - 1.7, sweep = delta > 0 ? 1 : 0;
    const arc = `M${polar(a, out)} A${out} ${out} 0 0 ${sweep} ${polar(end, out)} L${polar(end, inside)} A${inside} ${inside} 0 0 ${1 - sweep} ${polar(a, inside)}Z`;
    svg += `<path d="${arc}" fill="${sea}"/>`;
    svg += `<path d="M${polar(side, r - 5)} L${polar(end, r)} L${polar(side, r + 5)}Z" fill="${sea}"/>`;
  }
  for (const {i} of trail) {
    const [x, y] = point(i, 152);
    svg += `<circle cx="${x}" cy="${y}" r="4" fill="${sea}"/>`;
  }
  const tonic = pretty(key.tonic);
  const sig = count === 0 ? "No accidentals" : Math.abs(count) + (count < 0 ? " flat" : " sharp") +
    (Math.abs(count) === 1 ? "" : "s");
  svg += label(340, 304, "TONIC", 13, quiet, 600) +
    label(340, 358, tonic, tonic.length > 4 ? 30 : 50, ink, 700) +
    label(340, 387, key.mode.toUpperCase(), 15, sea, 600) + label(340, 411, sig, 14, quiet);
  svg += '<circle cx="38" cy="665" r="6" fill="#ffad74"/><circle cx="244" cy="665" r="6" fill="#196a6d"/>' +
    label(52, 670, "Key signature", 15, ink, 500, "start") + label(258, 670, "Chord path", 15, ink, 500, "start") +
    label(650, 670, "CLOCKWISE  +P5", 13, quiet, 600, "end");
  return svg + "</svg>";
}

export function keyboard(collection) {
  const tones = new Map();
  function addTone(note, interval) {
    const p = pitchClass(note);
    const names = tones.get(p.pc) || [];
    names.push({name: pretty(note), interval});
    tones.set(p.pc, names);
  }
  collection.notes.forEach((note, i) => addTone(note, collection.intervals[i]));
  const extraBass = collection.bass && !collection.notes.includes(collection.bass);
  if (extraBass) addTone(collection.bass, "bass");
  const title = collection.symbol || (collection.tonic + " " + collection.mode);
  const chars = Array.from(title);
  const simpleTitle = chars.length > 40 ? chars.slice(0, 39).join("") + "…" : title;
  const description = collection.notes.join(" · ") + (extraBass ? " over " + collection.bass : "");
  let svg = sheet(828, 292, "Keyboard · " + title, description);
  svg += label(24, 35, simpleTitle, 22, ink, 700, "start") + label(803, 34, "C3 – B4    /    12-TET", 14, quiet, 600, "end");
  svg += '<rect x="19" y="50" width="790" height="202" rx="9" fill="#142b34"/>';
  function draw(pc, x, black) {
    const list = tones.get(pc);
    const w = black ? 34 : 54, h = black ? 117 : 190;
    const y = 55;
    const isRoot = list && list[0].interval === "P1";
    const bg = isRoot ? coral : list ? sea : black ? "#172d3d" : "#fffefa";
    const fg = isRoot ? ink : "#ffffff";
    const tip = list ? list.map(t => t.name + " " + t.interval).join(", ") : "";
    let g = `<g><title>${escapeText(tip)}</title><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${bg}" stroke="${ink}" stroke-width="1"/>`;
    if (list) {
      const t = list[x >= 414 && list.length > 1 ? 1 : 0];
      const size = Math.min(black ? 15 : 19, Math.floor((w - 3) * 1.5 / t.name.length));
      g += label(x + w / 2, y + h - 32, t.name, size, fg, 600) +
        label(x + w / 2, y + h - 12, t.interval, black ? 11 : 13, fg);
    }
    return g + "</g>";
  }
  for (let i = 0; i < 14; i++) svg += draw([0, 2, 4, 5, 7, 9, 11][i % 7], 23 + i * 56, false);
  for (let i = 0; i < 14; i++) {
    const pc = [1, 3, null, 6, 8, 10, null][i % 7];
    if (pc !== null) svg += draw(pc, 62 + i * 56, true);
  }
  return svg + label(24, 276, "C3", 13, quiet, 600, "start") + label(416, 276, "C4", 13, quiet, 600, "start") +
    label(803, 276, "ROOT  /  INTERVALS", 13, quiet, 500, "end") + "</svg>";
}
