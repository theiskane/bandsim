// The sound engine: the exact clock, the song playback and the drum sounds.
// The drums created with code here are a backup for the recordings in samples.js.

let audioContext = null; // the browser's sound engine, which also has the exact clock
let masterVolume = null; // every sound passes through this volume control
let backingInput = null; // the guitars and bass go in here
let drumInput = null;    // the player's drums go in here
let noiseBuffer = null;  // one second of random noise, shared by several drums
let songStartTime = 0;   // the moment on the audio clock when the song's first beat plays

// The mixing desk: how loud each group is, and how much of it echoes in the room.
const mix = {
  master:  0.5, // leaves room for several drums at once
  backing: { volume: 0.85, room: 0.25 },
  drums:   { volume: 1,    room: 0.6 },
};

// Must be called from a tap: phones block sound until the player touches the page.
function startAudio() {
  if (audioContext) return;

  // Newer iPhones: play sound even when the silent mode is on.
  if (navigator.audioSession) navigator.audioSession.type = "playback";

  audioContext = new AudioContext({ latencyHint: "interactive" });
  createMixer(audioContext);
  noiseBuffer = createNoise(audioContext);
  resumeAudio();
}

// Connects the band: groups -> master volume -> speaker, and a little through the room.
function createMixer(context) {
  masterVolume = context.createGain();
  masterVolume.gain.value = mix.master;
  masterVolume.connect(context.destination);

  const room = createRoom(context);
  backingInput = createGroup(context, mix.backing, room);
  drumInput = createGroup(context, mix.drums, room);
}

// The direct sound is not delayed at all. Only the echo goes through the room.
function createGroup(context, { volume, room: roomAmount }, room) {
  const group = context.createGain();
  group.gain.value = volume;
  group.connect(masterVolume);

  const roomSend = context.createGain();
  roomSend.gain.value = roomAmount;
  group.connect(roomSend).connect(room);
  return group;
}

// A small rehearsal room. Its echo is random noise that dies away in half a second,
// different in each ear, which is close to how a real room answers to a clap.
function createRoom(context) {
  const seconds = 0.5;
  const firstEchoSeconds = 0.012; // the walls are a few meters away
  const length = Math.ceil(seconds * context.sampleRate);
  const echo = context.createBuffer(2, length, context.sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const samples = echo.getChannelData(channel);
    for (let i = Math.ceil(firstEchoSeconds * context.sampleRate); i < length; i++) {
      const time = i / context.sampleRate;
      samples[i] = (Math.random() * 2 - 1) * Math.exp(-time / 0.09);
    }
  }

  const room = context.createConvolver();
  room.buffer = echo;

  // Low sounds would turn the echo muddy, and very high ones would make it hiss.
  const lowCut = context.createBiquadFilter();
  lowCut.type = "highpass";
  lowCut.frequency.value = 250;
  const highCut = context.createBiquadFilter();
  highCut.type = "lowpass";
  highCut.frequency.value = 5000;

  lowCut.connect(highCut).connect(room).connect(masterVolume);
  return lowCut;
}

// The phone may pause sound, for example during a call. This wakes it up again.
function resumeAudio() {
  // If the phone refuses, the next tap tries again.
  if (audioContext) audioContext.resume().catch(() => {});
}

// Stops the audio clock, so the song waits exactly where it was.
function pauseAudio() {
  if (audioContext) audioContext.suspend().catch(() => {});
}

// Starts the finished recording from its count-in.
function startSong(recording, onEnded) {
  const startTime = audioContext.currentTime + 0.3; // a short moment to get ready
  songStartTime = startTime + countInSeconds;

  const player = audioContext.createBufferSource();
  player.buffer = recording;
  player.connect(backingInput);
  player.onended = onEnded;
  player.start(startTime);
}

// Seconds since the song's first beat. Negative during the count-in.
function getSongTime() {
  return audioContext.currentTime - songStartTime;
}

function createNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// The moment on the audio clock when a finger touched the screen. The code may
// run slightly after the touch, so that waiting time is subtracted.
function getTapTime(event) {
  const waitedSeconds = (performance.now() - event.timeStamp) / 1000;
  return audioContext.currentTime - waitedSeconds;
}

// A volume control that starts loud and fades out, like a struck drum.
function createFade(time, volume, duration) {
  const fade = audioContext.createGain();
  fade.gain.setValueAtTime(volume, time);
  fade.gain.exponentialRampToValueAtTime(0.001, time + duration);
  fade.connect(drumInput);
  return fade;
}

// A tone that slides from one pitch to another: the body of a drum.
function playTone(time, { type, from, to, slide, volume, duration }) {
  const tone = audioContext.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(from, time);
  tone.frequency.exponentialRampToValueAtTime(to, time + slide);
  tone.connect(createFade(time, volume, duration));
  tone.start(time);
  tone.stop(time + duration);
}

// Noise without its low part: the rattle of a snare or the hiss of a cymbal.
function playNoise(time, { above, volume, duration }) {
  const noise = audioContext.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const filter = audioContext.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = above;
  noise.connect(filter);
  filter.connect(createFade(time, volume, duration));
  noise.start(time);
  noise.stop(time + duration);
}

// The recipe for each drum. Change the numbers to change the sound.
const drumSounds = {
  kick(time) {
    playTone(time, { type: "sine", from: 170, to: 50, slide: 0.12, volume: 1, duration: 0.4 });
    playTone(time, { type: "triangle", from: 900, to: 120, slide: 0.03, volume: 0.4, duration: 0.05 });
  },
  snare(time) {
    playTone(time, { type: "triangle", from: 240, to: 170, slide: 0.05, volume: 0.5, duration: 0.15 });
    playNoise(time, { above: 1500, volume: 0.6, duration: 0.2 });
  },
  hihat(time) {
    playNoise(time, { above: 7000, volume: 0.45, duration: 0.07 });
  },
  crash(time) {
    playNoise(time, { above: 3500, volume: 0.5, duration: 1.6 });
  },
  tomHigh(time) {
    playTone(time, { type: "triangle", from: 230, to: 170, slide: 0.1, volume: 0.9, duration: 0.35 });
  },
  tomMid(time) {
    playTone(time, { type: "triangle", from: 175, to: 130, slide: 0.1, volume: 0.9, duration: 0.4 });
  },
  tomLow(time) {
    playTone(time, { type: "triangle", from: 135, to: 95, slide: 0.1, volume: 1, duration: 0.45 });
  },
};

// Plays a drum now, or at an exact later moment on the audio clock.
function playDrum(name, time = audioContext.currentTime) {
  if (drumSamples[name]) playDrumSample(name, time);
  else drumSounds[name](time);
}

// Starts a cymbal roll that continues until stop() is called.
// setLevel(0) is quiet and dark, setLevel(1) loud and bright.
function playRoll() {
  const player = audioContext.createBufferSource();
  player.buffer = drumSamples.roll ? drumSamples.roll[0] : noiseBuffer;
  player.loop = true;

  const brightness = audioContext.createBiquadFilter();
  brightness.type = "lowpass";
  const loudness = audioContext.createGain();
  loudness.gain.value = 0;
  player.connect(brightness).connect(loudness).connect(drumInput);
  player.start();

  // setTargetAtTime glides to the new value, so the sound does not crackle.
  function setLevel(level) {
    const now = audioContext.currentTime;
    const volume = (0.12 + 0.88 * level ** 1.5) * drumSampleInfo.roll.volume;
    loudness.gain.setTargetAtTime(volume, now, 0.03);
    brightness.frequency.setTargetAtTime(2500 + 13000 * level, now, 0.03);
  }

  function stop() {
    const now = audioContext.currentTime;
    loudness.gain.setTargetAtTime(0, now, 0.12);
    player.stop(now + 1);
  }

  setLevel(0);
  return { setLevel, stop };
}
