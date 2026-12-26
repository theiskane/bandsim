// Finger gestures: a swipe across lanes plays a tom fill, and holding a finger
// down while pulling it up plays a growing cymbal roll.

const fillDrums = ["tomHigh", "tomMid", "tomLow"]; // one for each lane of the swipe
const pullShare = 0.35; // pulling this share of the screen height gives the loudest roll

// The fingers that are in the middle of a gesture: pointer id -> its gesture.
// Every finger has its own id, so several gestures can go on at the same time.
const activeGestures = new Map();

window.addEventListener("pointermove", (event) => {
  activeGestures.get(event.pointerId)?.move(event);
});

for (const eventName of ["pointerup", "pointercancel"]) {
  window.addEventListener(eventName, (event) => endGesture(event.pointerId));
}

function endGesture(pointerId) {
  activeGestures.get(pointerId)?.end();
  activeGestures.delete(pointerId);
}

function endAllGestures() {
  for (const pointerId of [...activeGestures.keys()]) endGesture(pointerId);
}

// Starts a fill where the finger landed. Each new lane to the right plays the next tom.
// Returns the gesture: "step" tells how many toms have been played.
function startFill(event) {
  const firstLane = getLaneNumber(event.clientX);
  const fill = {
    step: 0,
    move(moveEvent) {
      const wantedStep = getLaneNumber(moveEvent.clientX) - firstLane + 1;
      let time = audioContext.currentTime;
      // A fast finger can jump over a lane. Its tom is still played, slightly before the next.
      while (fill.step < Math.min(wantedStep, fillDrums.length)) {
        playDrum(fillDrums[fill.step], time);
        fill.step++;
        time += 0.05;
      }
    },
    end() {},
  };

  fill.move(event); // the first tom plays immediately
  activeGestures.set(event.pointerId, fill);
  return fill;
}

// Starts a cymbal roll. Its "level" goes from 0 (quiet) to 1 (loud) as the finger rises.
function startRoll(event) {
  const startY = event.clientY;
  const sound = playRoll();
  const roll = {
    level: 0,
    isHeld: true,
    move(moveEvent) {
      const pulled = (startY - moveEvent.clientY) / (window.innerHeight * pullShare);
      roll.level = Math.min(1, Math.max(0, pulled));
      sound.setLevel(roll.level);
    },
    end() {
      roll.isHeld = false;
      sound.stop();
    },
  };

  activeGestures.set(event.pointerId, roll);
  return roll;
}

// The lanes from left to right are 0, 1, 2 and 3.
function getLaneNumber(clientX) {
  const laneCount = Object.keys(lanes).length;
  const lane = Math.floor((clientX / window.innerWidth) * laneCount);
  return Math.min(laneCount - 1, Math.max(0, lane));
}
