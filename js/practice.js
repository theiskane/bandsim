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
  drawSwipeArrow(canvasHeight * 0.55, practiceFill ? practiceFill.step : 0, 0.45);
  drawPracticeRoll();
  requestAnimationFrame(updatePractice);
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
