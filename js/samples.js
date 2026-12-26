// Loads real drum, bass and guitar recordings. If they cannot be loaded,
// the game uses the sounds generated in audio.js and backing.js instead.

const soundVersion = 12; // raise this when a sound file changes, so phones fetch the new one

// How many different recordings each drum has, and how loudly they play.
const drumSampleInfo = {
  kick:  { count: 3, volume: 1.15 },
  snare: { count: 3, volume: 0.85 },
  hihat: { count: 3, volume: 0.7 },
  crash: { count: 2, volume: 0.75 },
};

const drumSamples = {};     // loaded recordings, for example drumSamples.kick[0]
const nextSampleIndex = {}; // which recording each drum plays next

async function loadDrumSamples() {
  // This context is only used for unpacking the files. It works before the first tap.
  const decoder = new OfflineAudioContext(1, 1, 44100);

  for (const [drum, { count }] of Object.entries(drumSampleInfo)) {
    const loading = [];
    for (let number = 1; number <= count; number++) {
      loading.push(loadSample(decoder, `sounds/drums/${drum}-${number}.wav`));
    }
    Promise.all(loading).then(
      (recordings) => { drumSamples[drum] = recordings; },
      (error) => console.warn(`Using the generated ${drum} sound:`, error.message)
    );
  }
}

// Recorded notes. The notes between them are made by changing the speed a little.
// Files are named by note, with "s" for sharp: "F#1" is in fs1-long-1.wav and so on.
const bassNotes = ["E1", "F#1", "A1", "C2", "D#2"];
const guitarNotes = ["E2", "F#2", "A2", "C3", "D#3", "F#3", "A3", "C4", "D#4"];
const loadingLimit = 10000; // milliseconds before the game stops waiting for an instrument

// Bass notes have long and short recordings.
function loadBassSamples() {
  return loadInstrument("bass", bassNotes, { long: "-long", short: "-short" });
}

// Guitar notes have only long recordings. backing.js mutes them when needed.
function loadGuitarSamples() {
  return loadInstrument("guitar", guitarNotes, { long: "" });
}

// Returns a promise of a list of notes, or of null if they did not load in time.
// There are two recordings of everything, so repeated notes are not identical.
function loadInstrument(instrument, notes, kinds) {
  const decoder = new OfflineAudioContext(1, 1, 44100);

  const loading = notes.map(async (note) => {
    const file = `sounds/${instrument}/${note.toLowerCase().replace("#", "s")}`;
    const sample = { frequency: noteToFrequency(note) };
    await Promise.all(Object.entries(kinds).map(async ([kind, ending]) => {
      sample[kind] = await Promise.all([
        loadSample(decoder, `${file}${ending}-1.wav`),
        loadSample(decoder, `${file}${ending}-2.wav`),
      ]);
    }));
    return sample;
  });
  const tooSlow = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("loading took too long")), loadingLimit);
  });

  return Promise.race([Promise.all(loading), tooSlow]).catch((error) => {
    console.warn(`Using the generated ${instrument} sound:`, error.message);
    return null;
  });
}

async function loadSample(decoder, url) {
  const response = await fetch(`${url}?v=${soundVersion}`);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return decoder.decodeAudioData(await response.arrayBuffer());
}

// Plays the drum's next recording. Taking turns, and changing the pitch and volume
// slightly, keeps fast hits from sounding like a machine.
function playDrumSample(drum, time) {
  const recordings = drumSamples[drum];
  const index = nextSampleIndex[drum] ?? 0;
  nextSampleIndex[drum] = (index + 1) % recordings.length;

  const player = audioContext.createBufferSource();
  player.buffer = recordings[index];
  player.playbackRate.value = randomBetween(0.985, 1.015);

  const volume = audioContext.createGain();
  volume.gain.value = drumSampleInfo[drum].volume * randomBetween(0.9, 1);

  player.connect(volume).connect(masterVolume);
  player.start(time);
}

function randomBetween(low, high) {
  return low + Math.random() * (high - low);
}
