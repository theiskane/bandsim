// Connects the screen to the sounds: the start button, the song and the drum pads.

const startScreen = document.getElementById("start-screen");
const startButton = document.getElementById("start-button");
const startMessage = document.getElementById("start-message");
const drumKit = document.getElementById("drum-kit");
const countIn = document.getElementById("count-in");
const scoreDisplay = document.getElementById("score");

let songFill = null; // the swipe in progress during the song
let songRoll = null; // the cymbal roll in progress: { note, gesture }
let backing = null; // the finished recording of the guitar and bass

// Prepare the sounds as soon as the page opens.
loadDrumSamples();
Promise.all([loadGuitarSamples(), loadBassSamples()]).then(renderBacking).then(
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

startButton.addEventListener("click", startGame);
replayButton.addEventListener("click", startGame);

homeButton.addEventListener("click", () => {
  resultScreen.hidden = true;
  startScreen.hidden = false;
});

function startGame() {
  startAudio();
  resumeAudio();
  startScreen.hidden = true;
  resultScreen.hidden = true;
  drumKit.hidden = false;
  measureLanes();
  resetScore();
  clearGrades();
  startSong(backing, endSong);
  requestAnimationFrame(updateScreen);
}

function endSong() {
  endAllGestures();
  drumKit.hidden = true;
  showResults();
}

// Runs on every screen refresh while the song plays.
// The time comes from the audio clock, so the picture cannot drift away from the music.
function updateScreen(frameTime) {
  if (drumKit.hidden) return; // the song has ended
  // The player hears everything a little late, so the picture waits just as long.
  const songTime = getSmoothSongTime(frameTime) - delaySeconds;
  showCountIn(songTime);
  for (const note of collectMissedNotes(songTime)) {
    showGrade(note.drum, missGrade, songTime);
    // The finger was held too long, so the roll is stopped for the player.
    if (songRoll?.note.release === note) endGesture(songRoll.gesture.pointerId);
  }
  for (const note of findLateSwipes(songTime)) endSwipe(note, false);
  drawNotes(songTime);
  scoreDisplay.textContent = score;
  requestAnimationFrame(updateScreen);
}

// Shows 1, 2, 3, 4 before the song.
function showCountIn(songTime) {
  const beat = Math.floor((songTime + countInSeconds) / secondsPerBeat) + 1;
  countIn.textContent = beat >= 1 && beat <= song.beatsPerBar ? beat : "";
}

// The calibrated delay is removed, so a tap on the heard beat is a perfect one.
function getHeardSongTime(audioTime) {
  return audioTime - songStartTime - delaySeconds;
}

function endSwipe(note, isComplete) {
  const grade = finishSwipe(note, isComplete);
  if (grade) showGrade(note.drum, grade, getHeardSongTime(audioContext.currentTime));
}

function endSongRoll(note, liftEvent, level) {
  songRoll = null;
  if (noteGrades.has(note.release)) return; // held too long, already a miss

  const now = getHeardSongTime(audioContext.currentTime);
  const liftSongTime = liftEvent ? getHeardSongTime(getTapTime(liftEvent)) : -Infinity;
  showGrade(note.drum, gradeRelease(note.release, liftSongTime, level), now);
}

for (const pad of document.querySelectorAll(".pad")) {
  // "pointerdown" fires the moment a finger lands. "click" would wait for it to lift.
  pad.addEventListener("pointerdown", (event) => {
    const drum = pad.dataset.drum;
    resumeAudio();
    if (isPracticing) {
      practicePad(event, drum);
      return;
    }
    const tapSongTime = getHeardSongTime(getTapTime(event));
    const found = findNote(drum, tapSongTime);

    if (found?.note.type === "roll") {
      giveGrade(found.note, found.grade);
      showGrade(drum, found.grade, tapSongTime);
      const gesture = startRoll(event, (liftEvent, level) => {
        endSongRoll(found.note, liftEvent, level);
      });
      songRoll = { note: found.note, gesture };
      return;
    }

    pad.classList.add("hit");
    if (found?.note.type === "swipe") {
      beginSwipe(found.note, found.grade);
      songFill = startFill(event, (isComplete) => endSwipe(found.note, isComplete));
      return;
    }
    playDrum(drum);
    if (found) {
      giveGrade(found.note, found.grade);
      showGrade(drum, found.grade, tapSongTime);
    }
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
