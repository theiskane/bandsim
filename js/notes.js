// Draws the hit line and the falling drum notes.

const fallSeconds = 1.6;      // how long a note is visible before its hit. Smaller = faster
const hitLinePosition = 0.8;  // height of the hit line: 0 is the top of the screen, 1 the bottom
const noteHeight = 22;

const noteCanvas = document.getElementById("note-canvas");
const pen = noteCanvas.getContext("2d");
const drumNotes = createDrumNotes();

let lanes = {}; // the place and color of each drum's lane, for example lanes.kick.left
let canvasWidth = 0;
let canvasHeight = 0;

// Reads where the lanes are on this screen. Needed again if the screen size changes.
function measureLanes() {
  const area = noteCanvas.getBoundingClientRect();
  canvasWidth = area.width;
  canvasHeight = area.height;

  // Phone screens have 2-3 real pixels per CSS pixel. Use them all for a sharp picture.
  const sharpness = window.devicePixelRatio || 1;
  noteCanvas.width = Math.round(canvasWidth * sharpness);
  noteCanvas.height = Math.round(canvasHeight * sharpness);
  pen.setTransform(sharpness, 0, 0, sharpness, 0, 0);

  lanes = {};
  for (const pad of document.querySelectorAll(".pad")) {
    const lane = pad.getBoundingClientRect();
    lanes[pad.dataset.drum] = {
      left: lane.left - area.left,
      width: lane.width,
      color: getComputedStyle(pad).getPropertyValue("--pad-color").trim(),
    };
  }
}

window.addEventListener("resize", measureLanes);

function drawNotes(songTime) {
  const hitLineY = canvasHeight * hitLinePosition;
  pen.clearRect(0, 0, canvasWidth, canvasHeight);

  pen.fillStyle = "#f4f0fa";
  pen.fillRect(0, hitLineY - 2, canvasWidth, 4);

  for (const note of drumNotes) {
    const secondsLeft = note.time - songTime;
    if (secondsLeft > fallSeconds) break; // this and all later notes are still off the screen

    // 0 seconds left = exactly on the line. Below the line the number is negative.
    const y = hitLineY * (1 - secondsLeft / fallSeconds);
    if (y > canvasHeight + noteHeight) continue; // already gone

    const lane = lanes[note.drum];
    pen.globalAlpha = secondsLeft < 0 ? 0.3 : 1; // fade notes that have passed the line
    pen.fillStyle = lane.color;
    pen.beginPath();
    pen.rect(lane.left + 8, y - noteHeight / 2, lane.width - 16, noteHeight);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

// On some phones the audio clock moves in small jumps, which would make the notes shake.
// This follows the clock smoothly: move by the time between screen refreshes, then
// correct a little towards the real audio time.
let smoothTime = 0;
let previousFrameTime = 0;

function getSmoothSongTime(frameTime) {
  const audioTime = getSongTime();
  smoothTime += (frameTime - previousFrameTime) / 1000;
  previousFrameTime = frameTime;

  const difference = audioTime - smoothTime;
  if (Math.abs(difference) > 0.05 || audioContext.state !== "running") {
    smoothTime = audioTime; // too far off, for example after a pause
  } else {
    smoothTime += difference * 0.1;
  }
  return smoothTime;
}
