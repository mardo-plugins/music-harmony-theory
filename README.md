# Harmony & Theory

Spell a chord, compare tunings, or audit a four-part passage in a Markdown note. Mardo 1.2.8+ · API v1 · MIT · offline · no permissions or default shortcuts.

```sh
mardo plugin install mardo.music-harmony-theory
# From the local source checkout
mardo plugin install ./music-harmony-theory
```

Use a `harmony`, `theory` or `chords-theory` fence. The inline report refreshes after you pause. Switch to Source Code or run **Harmony & Theory — Toggle inline reports** in the Command Palette to edit the source. Each block starts in C major with A4 at 440 Hz.

```harmony
key C major
chord Cmaj9#11/G F#m7b5 Bb13alt Dsus4 G7/B
identify E3 G3 C4
progression D G7 C | C5
circle
keyboard chord Cmaj9#11/G
```

`progression` analyzes chord symbols in order. The optional note after `|` gives the final soprano. Here `D` is `V/V` and the arrival on C is a PAC. A root-position authentic cadence with no soprano stays `PAC/IAC`. The analyzer also recognizes HC, Plagal and Deceptive endings.

```theory
concert 442
pitch A4 69 a' C,, helm:C
interval C D#
interval C Eb
transpose C#4 -m3
tune C4 E4
scale F# harmonic minor
keyboard scale D dorian
satb G4 E4 C4 C3 | A4 F4 D4 D3
```

<img src="media/fifths.png" width="420" alt="D to G7 to C on the circle of fifths">

<img src="media/keyboard.png" width="660" alt="Two octaves showing the notes and intervals of Cmaj9 sharp 11 over G">

## Reading a report

- **Pitch** uses letter spelling on the line of fifths. `C#` and `Db` share a piano key. Their interval from C is A1 and m2 respectively. Use `#`, `b`, `x`, repeated accidentals or music symbols. Absolute input accepts scientific notation, MIDI 0–127 or Helmholtz. Prefix bare uppercase Helmholtz notes with `helm:` to distinguish them from pitch classes.
- **Tuning** fixes the first pitch at its 12-TET frequency. The other columns compare the second pitch to its equal-tempered frequency in Hz and cents. The five-limit lattice uses F–C–G–D relative to C as its base row and pure major thirds between rows. The Pythagorean fifth is 3/2 and the quarter-comma fifth is the fourth root of 5.
- **Key** sets the seven-degree context. **Scale** inspects any collection without changing that context. Both accept major, minor, Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian, Locrian, harmonic minor, ascending melodic minor (`melodic minor`) and double harmonic. Additional scales include major/minor pentatonic, blues, whole tone, diminished octatonic (whole–half) and half whole. Symmetric collections have no unique signature. Other altered collections show their parent signature.
- **Chord** supports triads, diminished and augmented forms, suspended chords, 6/9, sevenths through thirteenths, alterations, `add`, `omit` and slash basses. `alt` lists both altered fifths and ninths as available colors. **Identify** matches complete voicings against chord templates, treats the lowest absolute note or first pitch class as bass and lists alternative readings.
- **Function** uses spelling, chord quality, inversion, key membership and the next root. Labels include `V7/V`, `bVI`, `bVII`, `subV7` and `bII6`. These are local interpretations. Set a new `key` at a modulation.
- **SATB** takes up to 16 columns of four absolute notes, ordered soprano to bass and separated by `|`. It checks adjacent crossings and overlaps. Parallel perfect fifths and octaves require both voices to move in the same direction and include compounds and unisons. Direct (hidden) fifths and octaves require similar motion in the outer voices with a soprano leap of a third or more. For MIDI numbers, a leap exceeds two semitones. The leading tone, including the raised seventh in minor, must rise a semitone to the tonic in the next column.
- **Circle** follows the last progression or accepts its own chord list. The outer ring shows major keys and the inner ring their relative minors. **Keyboard** alone displays the current key. A non-chord slash bass, such as F# in `Dsus2/F#`, gets its own bass label. Both diagrams are self-contained SVG 1.1.

## Limits and tests

Use up to eight matching fences, 96 instructions, four charts and 1,024 progression chords per note. Each fence allows 4,096 UTF-16 units, 48 lines and 480 characters per line. Use `//` for whole-line comments. Failed instructions show a line number.

From this folder, `npm test` runs the three standalone Node suites without installing packages. Each `test/*.mjs` suite also runs directly in Apple JSC. In the source checkout, `bash test/verify.sh` checks the store archive, Swift ESM rewrite, byte-identical transcripts from both working directories and every SVG with `xmllint --noout --nonet`. It times 500 progression analyses, 500 SATB audits and 50 diagrams per engine. The property suite uses 1,024 seeded sets.
