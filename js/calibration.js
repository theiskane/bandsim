// Measures the delay between the audio clock and the player's taps.
// The player taps along with a steady click, and the typical error is the delay.

const clickInterval = 0.75;  // seconds between clicks
const listenClicks = 4;      // the first clicks are only for finding the rhythm
const measuredClicks = 16;
const neededTaps = 10;       // fewer taps than this is not reliable
const earliestTap = -0.2;    // a tap from 0.2 s before a click...
const maxSpread = 0.04;      // typical unevenness allowed, in seconds
const storageKey = "bandsim-delay-seconds";

const calibrateButton = document.getElementById("calibrate-button");
const delayInfo = document.getElementById("delay-info");
const calibrationScreen = document.getElementById("calibration-screen");
const calibrationMessage = document.getElementById("calibration-message");
const tapArea = document.getElementById("tap-area");
const retryButton = document.getElementById("retry-button");
const calibrationBackButton = document.getElementById("calibration-back-button");

let savedDelay = loadDelay();         // null = never calibrated
let delaySeconds = savedDelay ?? 0;   // the rest of the game uses this
let measurement = null;               // the calibration in progress, or null
showDelayInfo();

calibrateButton.addEventListener("click", () => {
  startScreen.hidden = true;
  calibrationScreen.hidden = false;
  startCalibration();
});

retryButton.addEventListener("click", startCalibration);

calibrationBackButton.addEventListener("click", () => {
  stopCalibration();
  calibrationScreen.hidden = true;
  startScreen.hidden = false;
});

tapArea.addEventListener("pointerdown", (event) => {
  resumeAudio();
  tapArea.classList.add("hit");
  if (measurement) recordTap(getTapTime(event));
});

for (const eventName of ["pointerup", "pointerleave", "pointercancel"]) {
  tapArea.addEventListener(eventName, () => tapArea.classList.remove("hit"));
}

tapArea.addEventListener("contextmenu", (event) => event.preventDefault());

function startCalibration() {
  startAudio();
  resumeAudio();
  tapArea.hidden = false;
  retryButton.hidden = true;

  const volume = audioContext.createGain();
  volume.connect(masterVolume);
  const firstClick = audioContext.currentTime + 0.8;
  for (let i = 0; i < listenClicks + measuredClicks; i++) {
    addClick(audioContext, volume, firstClick + i * clickInterval);
  }

  measurement = {
    volume,
    firstClick,
    errors: new Map(), // click number -> how late the tap was, in seconds
  };
  requestAnimationFrame(updateCalibration);
}

function stopCalibration() {
  if (measurement) measurement.volume.disconnect(); // silences the remaining clicks
  measurement = null;
}

// Finds the click that the tap belongs to and saves how late the tap was.
function recordTap(tapTime) {
  const sinceFirst = tapTime - measurement.firstClick;
  // ...to 0.55 s after it belongs to that click. Bluetooth can be this slow.
  const click = Math.floor((sinceFirst - earliestTap) / clickInterval);
  const isMeasured = click >= listenClicks && click < listenClicks + measuredClicks;
  if (isMeasured && !measurement.errors.has(click)) {
    measurement.errors.set(click, sinceFirst - click * clickInterval);
  }
}

function updateCalibration() {
  if (!measurement) return;
  const sinceFirst = audioContext.currentTime - measurement.firstClick;
  const lastTapTime = (listenClicks + measuredClicks) * clickInterval + earliestTap;

  if (sinceFirst > lastTapTime) {
    finishCalibration();
    return;
  }
  calibrationMessage.textContent = sinceFirst < (listenClicks - 1) * clickInterval + 0.2
    ? "Kuuntele ensin naksutusta…"
    : `Napauta naksujen tahtiin. ${measurement.errors.size}/${measuredClicks}`;
  requestAnimationFrame(updateCalibration);
}

function finishCalibration() {
  const errors = [...measurement.errors.values()];
  stopCalibration();
  tapArea.hidden = true;
  retryButton.hidden = false;
  // One tap too many must not press the button by accident.
  retryButton.disabled = true;
  setTimeout(() => { retryButton.disabled = false; }, 1000);

  if (errors.length < neededTaps) {
    calibrationMessage.textContent = "Napautuksia tuli liian vähän. Kokeile uudelleen.";
    return;
  }

  const delay = median(errors);
  const spread = median(errors.map((error) => Math.abs(error - delay)));
  if (spread > maxSpread) {
    calibrationMessage.textContent = "Naputus oli epätasaista. Kokeile uudelleen.";
    return;
  }

  savedDelay = delay;
  delaySeconds = delay;
  saveDelay(delay);
  showDelayInfo();
  calibrationMessage.textContent = `Valmis! Viive on ${toMilliseconds(delay)} ms.`;
}

// The middle value of a sorted list. One badly missed tap does not spoil it.
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function toMilliseconds(seconds) {
  return Math.round(seconds * 1000);
}

function showDelayInfo() {
  delayInfo.textContent = savedDelay === null
    ? "Viivettä ei ole vielä kalibroitu."
    : `Viive: ${toMilliseconds(savedDelay)} ms. Kalibroi uudelleen, jos vaihdat kuulokkeita.`;
}

// The browser may block saving, for example in private mode. The game still works then.
function saveDelay(delay) {
  try {
    localStorage.setItem(storageKey, String(delay));
  } catch {}
}

function loadDelay() {
  try {
    const delay = parseFloat(localStorage.getItem(storageKey));
    return Number.isFinite(delay) ? delay : null;
  } catch {
    return null;
  }
}
