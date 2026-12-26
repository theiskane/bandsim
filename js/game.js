// Connects the screen to the sounds: the start button and the drum pads.

const startScreen = document.getElementById("start-screen");
const drumKit = document.getElementById("drum-kit");

document.getElementById("start-button").addEventListener("click", () => {
  startAudio();
  startScreen.hidden = true;
  drumKit.hidden = false;
});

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

// Wake the sound up when the player returns from another app.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resumeAudio();
});
