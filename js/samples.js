// Loads real drum and bass recordings. If they cannot be loaded,
// the game uses the sounds generated in audio.js and backing.js instead.

const soundVersion = 11; // raise this when a sound file changes, so phones fetch the new one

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

// Recorded bass notes. The notes between them are made by changing the speed a little.
const bassSampleInfo = [
  { file: "e1",  note: "E1" },
  { file: "fs1", note: "F#1" },
  { file: "a1",  note: "A1" },
  { file: "c2",  note: "C2" },
  { file: "ds2", note: "D#2" },
];
const bassLoadingLimit = 8000; // milliseconds before the game stops waiting for the bass

// Returns a promise of the bass notes, or of null if they did not load in time.
// Each note has two long and two short recordings.
function loadBassSamples() {
  const decoder = new OfflineAudioContext(1, 1, 44100);
  const load = (name) => loadSample(decoder, `sounds/bass/${name}.wav`);

  const loading = bassSampleInfo.map(async ({ file, note }) => ({
    frequency: noteToFrequency(note),
    long: await Promise.all([load(`${file}-long-1`), load(`${file}-long-2`)]),
    short: await Promise.all([load(`${file}-short-1`), load(`${file}-short-2`)]),
  }));
  const tooSlow = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("loading took too long")), bassLoadingLimit);
  });

  return Promise.race([Promise.all(loading), tooSlow]).catch((error) => {
    console.warn("Using the generated bass sound:", error.message);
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
