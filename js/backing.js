// Plays the guitar and bass into memory before the game starts.
// The phone then only has to play one finished recording, so it stays steady.

const sampleRate = 44100;
const channelCount = 2;         // stereo: left and right
const backingTailSeconds = 1.5; // silence after the last chord
const barsPerPart = 4;          // the song is prepared in parts of this many bars

// Returns a promise of a finished recording: count-in, song and tail.
// Small parts are prepared at the same time and then joined, which is much faster
// than preparing the whole song at once.
async function renderBacking([guitarSamples, bassSamples]) {
  const secondsPerPart = barsPerPart * song.beatsPerBar * secondsPerBeat;
  const partCount = Math.ceil(song.bars.length / barsPerPart);
  const notes = createSongNotes();

  const parts = [{ start: 0, recording: renderCountIn() }];
  for (let part = 0; part < partCount; part++) {
    // The small margin avoids rounding errors when a note is exactly on the border.
    const from = part * secondsPerPart - 0.001;
    const partNotes = notes
      .filter((note) => note.time >= from && note.time < from + secondsPerPart)
      .map((note) => ({ ...note, time: note.time - part * secondsPerPart }));
    parts.push({
      start: countInSeconds + part * secondsPerPart,
      recording: renderPart(partNotes, secondsPerPart, guitarSamples, bassSamples),
    });
  }
  return joinParts(parts, countInSeconds + songSeconds + backingTailSeconds);
}

function renderCountIn() {
  const context = createPartContext(countInSeconds);
  for (let beat = 0; beat < song.beatsPerBar; beat++) {
    addClick(context, context.destination, beat * secondsPerBeat);
  }
  return context.startRendering();
}

// An instrument without recordings (null) is generated with simple tones instead.
function renderPart(notes, seconds, guitarSamples, bassSamples) {
  const context = createPartContext(seconds + 0.1); // room for the last echo of the amp

  if (guitarSamples) addRecordedGuitar(context, notes, guitarSamples);
  else addGeneratedGuitar(context, notes);

  if (bassSamples) addRecordedBass(context, notes, bassSamples);
  else addGeneratedBass(context, notes);

  return context.startRendering();
}

function createPartContext(seconds) {
  return new OfflineAudioContext(channelCount, Math.ceil(seconds * sampleRate), sampleRate);
}

// Adds every part to one long recording, starting at the part's own time.
async function joinParts(parts, seconds) {
  const length = Math.ceil(seconds * sampleRate);
  const joined = new AudioBuffer({ length, sampleRate, numberOfChannels: channelCount });

  for (const { start, recording } of parts) {
    const part = await recording;
    const offset = Math.round(start * sampleRate);
    for (let channel = 0; channel < channelCount; channel++) {
      const partSamples = part.getChannelData(channel);
      const joinedSamples = joined.getChannelData(channel);
      for (let i = 0; i < partSamples.length && offset + i < length; i++) {
        joinedSamples[offset + i] += partSamples[i];
      }
    }
  }
  return joined;
}

// A power chord is the root, the fifth (1.5 times the pitch) and the octave.
const powerChord = [1, 1.5, 2];

// Two guitarists play the same riff through their own amps, like on rock records:
// one on the left and one on the right.
// The second one is a few milliseconds late and very slightly out of tune.
function addRecordedGuitar(context, notes, samples) {
  const guitarists = [
    { amp: createGuitarAmp(context, { fuzz: 45, presence: 2400, side: -0.75 }), late: 0, tuning: 1 },
    { amp: createGuitarAmp(context, { fuzz: 35, presence: 3000, side: 0.75 }), late: 0.007, tuning: 1.003 },
  ];

  guitarists.forEach(({ amp, late, tuning }, player) => {
    // The palm resting on the strings makes muted notes darker.
    const palm = createFilter(context, "lowpass", 1800);
    palm.connect(amp);

    notes.forEach((note, index) => {
      for (const interval of powerChord) {
        addRecordedNote(context, note.muted ? palm : amp, {
          samples,
          turn: index + player,
          frequency: note.frequency * interval * tuning,
          time: note.time + late,
          length: note.duration * (note.muted ? 0.75 : 0.95) - late,
          diesQuickly: note.muted,
        });
      }
    });
  });
}

// The bass plays the same riff one octave lower.
function addRecordedBass(context, notes, samples) {
  const amp = createAmp(context, { drive: 3, lowCut: 40, highCut: 1800, volume: 0.36 });
  // Removes the click of the string against the frets before the amp makes it louder.
  const softer = createFilter(context, "lowpass", 900);
  softer.connect(amp);

  notes.forEach((note, index) => {
    addRecordedNote(context, softer, {
      samples,
      turn: index,
      frequency: note.frequency / 2,
      time: note.time,
      length: note.duration * (note.muted ? 0.7 : 0.95),
    });
  });
}

// Plays the closest recording slightly faster or slower to reach the right pitch.
// "turn" chooses between the two recordings of the same note.
// "diesQuickly" imitates a string that the palm stops from ringing.
function addRecordedNote(context, output, options) {
  const { samples, turn, frequency, time, length, diesQuickly = false } = options;
  const distance = (sample) => Math.abs(Math.log2(sample.frequency / frequency));
  const closest = samples.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  const { recordings } = closest;

  const player = context.createBufferSource();
  player.buffer = recordings[turn % recordings.length];
  player.playbackRate.value = frequency / closest.frequency;

  // A finger stops the string at the end of the note.
  const end = time + length;
  const loudness = context.createGain();
  if (diesQuickly) {
    loudness.gain.setValueAtTime(1.3, time);
    loudness.gain.setTargetAtTime(0, time + 0.015, 0.035);
  } else {
    loudness.gain.setValueAtTime(1, end - 0.03);
    loudness.gain.linearRampToValueAtTime(0, end);
  }

  player.connect(loudness).connect(output);
  player.start(time);
  player.stop(end);
}

// The backup sounds: simple tones instead of recordings.
function addGeneratedGuitar(context, notes) {
  const amp = createAmp(context, { drive: 6, lowCut: 100, highCut: 3800, volume: 0.22 });
  for (const note of notes) {
    for (const interval of powerChord) {
      addString(context, amp, note, note.time, note.frequency * interval);
    }
  }
}

function addGeneratedBass(context, notes) {
  const amp = createAmp(context, { drive: 2, lowCut: 35, highCut: 900, volume: 0.4 });
  for (const note of notes) {
    addString(context, amp, note, note.time, note.frequency / 2);
  }
}

// A rock guitar amp. The order of the parts is the same as in a real one.
// Side: -1 is the left ear, 0 the middle and 1 the right ear.
function createGuitarAmp(context, { fuzz, presence, side }) {
  const parts = [
    // Before the fuzz: low sounds would make it rattle, and more middle makes it sing.
    createFilter(context, "highpass", 260),
    createFilter(context, "highpass", 180),
    createFilter(context, "peaking", 1000, 6),
    createDistortion(context, fuzz),
    // The speaker cabinet: some warmth, a small dip in the middle, bite, and a soft top.
    createFilter(context, "highpass", 90),
    createFilter(context, "peaking", 180, 2),
    createFilter(context, "peaking", 450, -3),
    createFilter(context, "peaking", presence, 5),
    createFilter(context, "lowpass", 5500),
    createFilter(context, "lowpass", 6500),
  ];
  const volume = context.createGain();
  volume.gain.value = 0.115;
  const position = context.createStereoPanner();
  position.pan.value = side;

  parts
    .reduce((from, to) => from.connect(to))
    .connect(volume)
    .connect(position)
    .connect(context.destination);
  return parts[0];
}

// A simple amp for the bass and the generated sounds.
function createAmp(context, { drive, lowCut, highCut, volume }) {
  const distortion = createDistortion(context, drive);
  const output = context.createGain();
  output.gain.value = volume;

  distortion
    .connect(createFilter(context, "highpass", lowCut))
    .connect(createFilter(context, "lowpass", highCut))
    .connect(output)
    .connect(context.destination);
  return distortion;
}

// Distortion squashes loud parts of the sound. A bigger drive squashes more.
function createDistortion(context, drive) {
  const distortion = context.createWaveShaper();
  distortion.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh(drive * (i / 2048 - 1)));
  distortion.oversample = "4x";
  return distortion;
}

// Boost is only used by "peaking" filters: decibels added around the frequency.
function createFilter(context, type, frequency, boost = 0) {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.gain.value = boost;
  return filter;
}

// One vibrating string. Muted notes are cut short, like with the palm on the strings.
function addString(context, amp, note, time, frequency) {
  const length = note.muted ? note.duration * 0.55 : note.duration * 0.95;
  const string = context.createOscillator();
  string.type = "sawtooth";
  string.frequency.value = frequency;

  const loudness = context.createGain();
  loudness.gain.setValueAtTime(0, time);
  loudness.gain.linearRampToValueAtTime(0.3, time + 0.004);
  loudness.gain.exponentialRampToValueAtTime(note.muted ? 0.03 : 0.12, time + length - 0.015);
  loudness.gain.linearRampToValueAtTime(0, time + length);

  string.connect(loudness).connect(amp);
  string.start(time);
  string.stop(time + length);
}

// A drumstick click for the count-in and the calibration.
function addClick(context, output, time) {
  const click = context.createOscillator();
  click.type = "triangle";
  click.frequency.value = 1800;
  const fade = context.createGain();
  fade.gain.setValueAtTime(0.6, time);
  fade.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
  click.connect(fade).connect(output);
  click.start(time);
  click.stop(time + 0.06);
}
