// Draws the hit line, the falling drum notes and the grade of each hit.

const fallSeconds = 1.6;      // how long a note is visible before its hit. Smaller = faster
const hitLinePosition = 0.8;  // height of the hit line: 0 is the top of the screen, 1 the bottom
const noteHeight = 22;
const gradeSeconds = 0.6;     // how long a grade such as "Hyvä" stays visible

const noteCanvas = document.getElementById("note-canvas");
const pen = noteCanvas.getContext("2d");
const drumNotes = createDrumNotes();

let lanes = {}; // the place and color of each drum's lane, for example lanes.kick.left
let shownGrades = {}; // the latest grade in each lane, for example shownGrades.kick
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
    if (y - getExtraHeight(note) > canvasHeight + noteHeight) continue; // already gone

    const grade = noteGrades.get(note);
    if (note.type === "release") continue; // drawn as a part of its roll
    if (note.type === "roll") {
      drawRoll(note, y, hitLineY);
      continue;
    }
    if (grade && grade !== missGrade) continue; // played, so it disappears

    if (note.type === "swipe") {
      // While the finger is swiping, it should follow the point where the arrow
      // crosses the hit line.
      drawSwipeArrow(y, activeSwipes.has(note) ? songFill.step : 0, grade === missGrade ? 0.3 : 1);
      continue;
    }

    const lane = lanes[note.drum];
    pen.globalAlpha = grade === missGrade ? 0.3 : 1; // fade missed notes
    pen.fillStyle = lane.color;
    pen.beginPath();
    pen.rect(lane.left + 8, y - noteHeight / 2, lane.width - 16, noteHeight);
    pen.fill();
  }
  drawGrades(songTime, hitLineY);
  pen.globalAlpha = 1;
}

// How far above its start a note reaches on the screen.
function getExtraHeight(note) {
  if (note.type === "swipe") return 2 * getSwipeRise();
  if (note.type === "roll") return (note.release.time - note.time) * getFallSpeed();
  return 0;
}

// Pixels per second.
function getFallSpeed() {
  return (canvasHeight * hitLinePosition) / fallSeconds;
}

// A cymbal roll is a wedge that grows wider, like the sound should grow louder.
// White fills it as the finger is pulled up. The finger lifts at the block on top.
function drawRoll(note, startY, hitLineY) {
  const releaseGrade = noteGrades.get(note.release);
  if (releaseGrade && releaseGrade !== missGrade) return; // finished, so it disappears

  const isHeld = songRoll?.note === note;
  const isMissed = noteGrades.get(note) === missGrade || releaseGrade === missGrade;
  const { left, width, color } = lanes.crash;
  const middle = left + width / 2;
  const endY = startY - getExtraHeight(note);

  function drawWedge(share) {
    pen.beginPath();
    pen.moveTo(middle - 10 * share, startY);
    pen.lineTo(middle - (width / 2 - 8) * share, endY);
    pen.lineTo(middle + (width / 2 - 8) * share, endY);
    pen.lineTo(middle + 10 * share, startY);
    pen.fill();
  }

  pen.save();
  if (isHeld) {
    // The part that has already been played is hidden below the hit line.
    pen.beginPath();
    pen.rect(left, 0, width, hitLineY);
    pen.clip();
  }
  pen.globalAlpha = isMissed ? 0.15 : 0.5;
  pen.fillStyle = color;
  drawWedge(1);
  if (isHeld) {
    pen.globalAlpha = 0.9;
    pen.fillStyle = "#f4f0fa";
    drawWedge(songRoll.gesture.level);
  }

  pen.globalAlpha = isMissed ? 0.3 : 1;
  pen.fillStyle = color;
  if (!isHeld) pen.fillRect(left + 8, startY - noteHeight / 2, width - 16, noteHeight);
  pen.fillRect(left + 8, endY - noteHeight / 2, width - 16, noteHeight);
  pen.fillStyle = "#14111a";
  pen.font = "700 14px system-ui, sans-serif";
  pen.textAlign = "center";
  pen.fillText("Irti!", middle, endY + 5);
  if (!isHeld) pen.fillText("Pidä ▲", middle, startY + 5);
  pen.restore();
}

// A slanted arrow from the snare lane to the crash lane. Its slope shows the speed:
// each lane's part reaches the hit line exactly when its tom should play.
// "y" is the height of the arrow's start. Each played tom lights up one part.
function drawSwipeArrow(y, litParts, unlitAlpha) {
  const rise = getSwipeRise();
  const points = [lanes.snare, lanes.hihat, lanes.crash].map((lane, index) => ({
    x: lane.left + lane.width / 2,
    y: y - index * rise,
  }));
  const [start, , tip] = points;
  const length = Math.hypot(tip.x - start.x, tip.y - start.y);

  function choosePart(index) {
    const isLit = index < litParts;
    pen.globalAlpha = isLit ? 1 : unlitAlpha;
    pen.fillStyle = pen.strokeStyle = isLit ? "#f4f0fa" : lanes.snare.color;
  }

  pen.lineWidth = 16;
  pen.lineCap = "butt";
  for (let index = 1; index < points.length; index++) {
    choosePart(index);
    pen.beginPath();
    pen.moveTo(points[index - 1].x, points[index - 1].y);
    pen.lineTo(points[index].x, points[index].y);
    pen.stroke();
  }
  drawTriangle(tip.x, tip.y, (tip.x - start.x) / length, (tip.y - start.y) / length);

  // The start looks like a normal snare note: this is where the finger lands.
  choosePart(0);
  pen.fillRect(lanes.snare.left + 8, y - noteHeight / 2, lanes.snare.width - 16, noteHeight);
  pen.globalAlpha = 1;
}

// How much higher the arrow is in each new lane: the distance that notes fall
// in the time between two toms.
function getSwipeRise() {
  return getFallSpeed() * secondsPerStep;
}

// An arrowhead. The direction is (1, 0) for right and (0, -1) for up.
function drawTriangle(x, y, directionX, directionY) {
  const size = 26;
  pen.beginPath();
  pen.moveTo(x + directionX * size, y + directionY * size);
  pen.lineTo(x - directionY * size, y + directionX * size);
  pen.lineTo(x + directionY * size, y - directionX * size);
  pen.fill();
}

function showGrade(drum, grade, songTime) {
  shownGrades[drum] = { grade, time: songTime };
}

function clearGrades() {
  shownGrades = {};
}

// Writes each lane's latest grade above the hit line. It rises and fades away.
function drawGrades(songTime, hitLineY) {
  pen.font = "700 14px system-ui, sans-serif";
  pen.textAlign = "center";

  for (const [drum, { grade, time }] of Object.entries(shownGrades)) {
    const age = Math.max(0, (songTime - time) / gradeSeconds); // 0 = new, 1 = gone
    if (age >= 1) continue;

    const lane = lanes[drum];
    const x = lane.left + lane.width / 2;
    const y = hitLineY - 24 - age * 20;
    pen.globalAlpha = 1 - age;
    // A dark edge keeps the text readable on top of a note.
    pen.strokeStyle = "#14111a";
    pen.lineWidth = 5;
    pen.lineJoin = "round";
    pen.strokeText(grade.name, x, y, lane.width - 4);
    pen.fillStyle = grade.color;
    pen.fillText(grade.name, x, y, lane.width - 4);
  }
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
