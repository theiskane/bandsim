// Loads real drum recordings. Until they have loaded, or if loading fails,
// the drums use the generated sounds in audio.js instead.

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
      loading.push(loadSample(decoder, `sounds/drums/${drum}-${number}.wav?v=10`));
    }
    Promise.all(loading).then(
      (recordings) => { drumSamples[drum] = recordings; },
      (error) => console.warn(`Using the generated ${drum} sound:`, error.message)
    );
  }
}

async function loadSample(decoder, url) {
  const response = await fetch(url);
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
