// The practice screen: trying the gestures freely, without the song or points.

const practiceButton = document.getElementById("practice-button");
const practiceBar = document.getElementById("practice-bar");
const practiceBackButton = document.getElementById("practice-back-button");

let isPracticing = false;
let practiceFill = null; // the latest swipe
let practiceRoll = null; // the latest cymbal roll

practiceButton.addEventListener("click", () => {
  startAudio();
  resumeAudio();
  isPracticing = true;
  practiceFill = null;
  practiceRoll = null;
  startScreen.hidden = true;
  drumKit.hidden = false;
  practiceBar.hidden = false;
  scoreDisplay.hidden = true;
  countIn.textContent = "";
  measureLanes();
  requestAnimationFrame(updatePractice);
});

practiceBackButton.addEventListener("click", () => {
  endAllGestures();
  isPracticing = false;
  drumKit.hidden = true;
  practiceBar.hidden = true;
  scoreDisplay.hidden = false;
  startScreen.hidden = false;
});

// Called when a finger lands on a lane during practice.
function practicePad(event, drum) {
  if (drum === "snare") practiceFill = startFill(event);
  else if (drum === "crash") practiceRoll = startRoll(event);
  else playDrum(drum);
}

function updatePractice() {
  if (!isPracticing) return;
  pen.clearRect(0, 0, canvasWidth, canvasHeight);
  drawPracticeSwipe();
  drawPracticeRoll();
  requestAnimationFrame(updatePractice);
}

// An arrow from the snare lane to the crash lane. Each played tom lights up one part.
function drawPracticeSwipe() {
  const y = canvasHeight * 0.42;
  const parts = [lanes.snare, lanes.hihat, lanes.crash];

  parts.forEach((lane, index) => {
    const isLast = index === parts.length - 1;
    pen.globalAlpha = practiceFill && index < practiceFill.step ? 1 : 0.35;
    pen.fillStyle = lanes.snare.color;
    pen.fillRect(lane.left, y - 12, lane.width - (isLast ? 30 : 0), 24);
    if (isLast) drawTriangle(lane.left + lane.width - 32, y, 1, 0);
  });
  pen.globalAlpha = 1;
}

// A bar that fills upwards as the finger is pulled up.
function drawPracticeRoll() {
  const { left, width, color } = lanes.crash;
  const bottom = canvasHeight * 0.86;
  const height = canvasHeight * pullShare;
  const level = practiceRoll?.isHeld ? practiceRoll.level : 0;

  pen.fillStyle = color;
  pen.globalAlpha = practiceRoll?.isHeld ? 0.45 : 0.25;
  pen.fillRect(left + width / 2 - 14, bottom - height, 28, height);
  pen.globalAlpha = 1;
  pen.fillRect(left + width / 2 - 14, bottom - height * level, 28, height * level);
  drawTriangle(left + width / 2, bottom - height + 2, 0, -1);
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
