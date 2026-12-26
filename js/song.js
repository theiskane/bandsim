// The song: tempo, riffs and structure. An original tune, written as text.
//
// Each bar has 8 steps (eighth notes):
//   E2  a ringing power chord     e2  the same chord, short and muted
//   -   keep the previous ringing .   silence

const riffs = {
  introA:  "E2 - e2 e2 G2 - e2 e2",
  introB:  "E2 - e2 e2 A#2 A2 G2 -",
  verseA:  "e2 e2 e2 G2 - e2 e2 e2",
  verseB:  "e2 e2 e2 A2 - G2 F#2 -",
  chorusC: "C3 - - - - - c3 c3",
  chorusG: "G2 - - - - - g2 g2",
  chorusD: "D3 - - - - - d3 d3",
  chorusE: "E2 - - e2 G2 - A2 -",
  ending:  "E2 - - - - - - -",
};

const song = {
  beatsPerMinute: 130,
  beatsPerBar: 4,
  stepsPerBeat: 2,
  bars: [
    // Intro
    "introA", "introB", "introA", "introB",
    // Verse
    "verseA", "verseB", "verseA", "verseB", "verseA", "verseB", "verseA", "verseB",
    // Chorus
    "chorusC", "chorusG", "chorusD", "chorusE", "chorusC", "chorusG", "chorusD", "chorusE",
    // Outro
    "introA", "introB", "introA", "ending",
  ],
};

const secondsPerBeat = 60 / song.beatsPerMinute;
const countInSeconds = song.beatsPerBar * secondsPerBeat; // four clicks before the song
const songSeconds = song.bars.length * song.beatsPerBar * secondsPerBeat;

// Turns the text riffs into a list of notes with exact times in seconds.
// Time 0 is the first beat after the count-in.
function createSongNotes() {
  const secondsPerStep = secondsPerBeat / song.stepsPerBeat;
  const steps = song.bars.flatMap((name) => riffs[name].split(" "));
  const notes = [];

  steps.forEach((step, index) => {
    if (step === ".") return;
    if (step === "-") {
      notes[notes.length - 1].duration += secondsPerStep;
      return;
    }
    notes.push({
      time: index * secondsPerStep,
      duration: secondsPerStep,
      frequency: noteToFrequency(step),
      muted: step === step.toLowerCase(),
    });
  });
  return notes;
}

// "A4" is 440 Hz, and each semitone multiplies the pitch by the 12th root of 2.
function noteToFrequency(note) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const semitone = names.indexOf(note.slice(0, -1).toUpperCase());
  const octave = Number(note.slice(-1));
  const semitonesFromA4 = semitone - 9 + (octave - 4) * 12;
  return 440 * 2 ** (semitonesFromA4 / 12);
}
