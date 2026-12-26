// Connects the screen to the sounds: the start button, the song and the drum pads.

const startScreen = document.getElementById("start-screen");
const startButton = document.getElementById("start-button");
const startMessage = document.getElementById("start-message");
const drumKit = document.getElementById("drum-kit");
const countIn = document.getElementById("count-in");

let backing = null; // the finished recording of the guitar and bass

// Prepare the song as soon as the page opens.
renderBacking().then(
  (recording) => {
    backing = recording;
    startButton.textContent = "Aloita";
    startButton.disabled = false;
  },
  () => {
    startMessage.textContent = "Bändi ei päässyt lavalle. Lataa sivu uudelleen.";
    startButton.hidden = true;
  }
);

startButton.addEventListener("click", () => {
  startAudio();
  resumeAudio();
  startScreen.hidden = true;
  drumKit.hidden = false;
  startSong(backing, endSong);
  showCountIn();
});

function endSong() {
  drumKit.hidden = true;
  startScreen.hidden = false;
  startMessage.textContent = "Kiitos, yleisö villiintyi!";
  startButton.textContent = "Soita uudelleen";
  // A last drum hit must not press the button by accident.
  startButton.disabled = true;
  setTimeout(() => { startButton.disabled = false; }, 1000);
}

// Shows 1, 2, 3, 4 before the song. The number comes from the audio clock on
// every screen refresh, so it cannot drift away from the music.
function showCountIn() {
  const beat = Math.floor((getSongTime() + countInSeconds) / secondsPerBeat) + 1;
  countIn.textContent = beat >= 1 && beat <= song.beatsPerBar ? beat : "";
  if (getSongTime() < 0) requestAnimationFrame(showCountIn);
}

for (const pad of document.querySelectorAll(".pad")) {
  // "pointerdown" fires the moment a finger lands. "click" would wait for it to lift.
  pad.addEventListener("pointerdown", () => {
    resumeAudio();
    playDrum(pad.dataset.drum);
    pad.classList.add("hit");
  });

  // Stop glowing when the finger lifts, slides away or is interrupted.
  for (const eventName of ["pointerup", "pointerleave", "pointercancel"]) {
    pad.addEventListener(eventName, () => pad.classList.remove("hit"));
  }
}

// A long press must not open the phone's menu in the middle of playing.
drumKit.addEventListener("contextmenu", (event) => event.preventDefault());

// Pause when the player switches to another app, and continue when they return.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseAudio();
  else resumeAudio();
});
