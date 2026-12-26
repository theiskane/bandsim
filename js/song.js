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

// Drum beats use the same 8 steps:
//   x  a hit                      >  a swipe to the right
//   ^  the start of a cymbal roll -  keep rolling
//   .  nothing
// The finger lifts when the roll ends, and that plays a crash.
const drumBeats = {
  rockCrash: {
    kick:  "x . . . x . . .",
    snare: ". . x . . . x .",
    crash: "x . . . . . . .",
  },
  rock: {
    kick:  "x . . . x . . .",
    snare: ". . x . . . x .",
  },
  fill: {
    kick:  "x . . . . . . .",
    snare: ". . x . x x x .",
  },
  verseA: {
    kick:  "x . . . x . . .",
    snare: ". . x . . . x .",
    hihat: ". x . . . x . .",
  },
  verseB: {
    kick:  "x . . . x . . .",
    snare: ". . x . . . x .",
    hihat: ". x . x . x . x",
  },
  chorusCrash: {
    kick:  "x . . x x . . .",
    snare: ". . x . . . x .",
    crash: "x . . . . . . .",
  },
  chorus: {
    kick:  "x . . x x . . .",
    snare: ". . x . . . x .",
    hihat: "x . . . . . . .",
  },
  tomFill: {
    kick:  "x . . . . . . .",
    snare: ". . x . > . . .",
  },
  // A roll through the whole bar. The crash comes on the first beat of the next bar.
  roll: {
    kick:  "x . x . x . x .",
    crash: "^ - - - - - - -",
  },
  chorusAfterRoll: {
    kick:  "x . . x x . . .",
    snare: ". . x . . . x .",
  },
  endingAfterRoll: {
    kick:  "x . . . . . . .",
  },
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
  // The drum beat for each bar above, in the same order
  drumBars: [
    // Intro
    "rockCrash", "fill", "rock", "tomFill",
    // Verse
    "verseA", "verseA", "verseA", "verseB", "verseA", "verseA", "verseA", "roll",
    // Chorus
    "chorusAfterRoll", "chorus", "chorusCrash", "tomFill", "chorusCrash", "chorus", "chorusCrash", "tomFill",
    // Outro
    "rockCrash", "tomFill", "roll", "endingAfterRoll",
  ],
};

const secondsPerBeat = 60 / song.beatsPerMinute;
const secondsPerStep = secondsPerBeat / song.stepsPerBeat;
const countInSeconds = song.beatsPerBar * secondsPerBeat; // four clicks before the song
const songSeconds = song.bars.length * song.beatsPerBar * secondsPerBeat;

// Turns the text riffs into a list of notes with exact times in seconds.
// Time 0 is the first beat after the count-in.
function createSongNotes() {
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

// The note type for each mark in the text beats.
const noteTypes = { x: "tap", ">": "swipe", "^": "roll" };

// Turns the text beats into a list of notes, for example { time: 0, drum: "kick", type: "tap" }.
// A roll becomes two notes: its start, and a "release" when the finger should lift.
function createDrumNotes() {
  const stepsPerBar = song.beatsPerBar * song.stepsPerBeat;
  const notes = [];

  song.drumBars.forEach((name, bar) => {
    for (const [drum, pattern] of Object.entries(drumBeats[name])) {
      const steps = pattern.split(" ");
      steps.forEach((step, index) => {
        const type = noteTypes[step];
        if (!type) return;

        const note = { time: (bar * stepsPerBar + index) * secondsPerStep, drum, type };
        notes.push(note);
        if (type === "roll") {
          const stepCount = 1 + steps.filter((other) => other === "-").length;
          note.release = {
            time: note.time + stepCount * secondsPerStep,
            drum,
            type: "release",
          };
          notes.push(note.release);
        }
      });
    }
  });
  return notes.sort((a, b) => a.time - b.time);
}

// "A4" is 440 Hz, and each semitone multiplies the pitch by the 12th root of 2.
function noteToFrequency(note) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const semitone = names.indexOf(note.slice(0, -1).toUpperCase());
  const octave = Number(note.slice(-1));
  const semitonesFromA4 = semitone - 9 + (octave - 4) * 12;
  return 440 * 2 ** (semitonesFromA4 / 12);
}
