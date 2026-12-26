// Plays the guitar and bass into memory before the game starts.
// The phone then only has to play one finished recording, so it stays steady.

const backingTailSeconds = 1.5; // lets the last chord fade out

// Returns a promise of a finished recording: count-in, song and tail.
// Without bass recordings (null) the bass is generated like the guitar.
function renderBacking(bassSamples) {
  const sampleRate = 44100;
  const seconds = countInSeconds + songSeconds + backingTailSeconds;
  const context = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate);

  const guitarAmp = createAmp(context, { drive: 6, lowCut: 100, highCut: 3800, volume: 0.22 });
  const bassAmp = bassSamples
    ? createAmp(context, { drive: 4, lowCut: 40, highCut: 2800, volume: 0.3 })
    : createAmp(context, { drive: 2, lowCut: 35, highCut: 900, volume: 0.4 });

  for (let beat = 0; beat < song.beatsPerBar; beat++) {
    addClick(context, context.destination, beat * secondsPerBeat);
  }

  createSongNotes().forEach((note, index) => {
    const time = countInSeconds + note.time;
    // A power chord is the root, the fifth (1.5 times the pitch) and the octave.
    for (const interval of [1, 1.5, 2]) {
      addString(context, guitarAmp, note, time, note.frequency * interval);
    }
    // The bass plays the same riff one octave lower.
    const bassFrequency = note.frequency / 2;
    if (bassSamples) {
      addBassSample(context, bassAmp, note, time, bassFrequency, bassSamples, index);
    } else {
      addString(context, bassAmp, note, time, bassFrequency);
    }
  });
  return context.startRendering();
}

// Distortion squashes the sound, and the filters act like a speaker cabinet.
function createAmp(context, { drive, lowCut, highCut, volume }) {
  const distortion = context.createWaveShaper();
  distortion.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(drive * (i / 1024 - 1)));
  distortion.oversample = "2x";

  const highpass = context.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = lowCut;

  const lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = highCut;

  const output = context.createGain();
  output.gain.value = volume;

  distortion.connect(highpass).connect(lowpass).connect(output).connect(context.destination);
  return distortion;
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

// One recorded bass note. The closest recording is played slightly faster or slower
// to reach the right pitch, and the two recordings of each note take turns.
function addBassSample(context, amp, note, time, frequency, bassSamples, index) {
  const distance = (sample) => Math.abs(Math.log2(sample.frequency / frequency));
  const closest = bassSamples.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  const recordings = note.muted ? closest.short : closest.long;

  const player = context.createBufferSource();
  player.buffer = recordings[index % recordings.length];
  player.playbackRate.value = frequency / closest.frequency;

  // A finger stops the string at the end of the note.
  const end = time + note.duration * (note.muted ? 0.7 : 0.95);
  const loudness = context.createGain();
  loudness.gain.setValueAtTime(1, end - 0.03);
  loudness.gain.linearRampToValueAtTime(0, end);

  player.connect(loudness).connect(amp);
  player.start(time);
  player.stop(end);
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
