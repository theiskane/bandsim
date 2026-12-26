// Finger gestures: a swipe across lanes plays a tom fill, and holding a finger
// down while pulling it up plays a growing cymbal roll.

const fillDrums = ["tomHigh", "tomMid", "tomLow"]; // one for each lane of the swipe
const tomPoint = 0.35; // a tom plays when the finger is this far into its lane, near the middle
const pullShare = 0.25; // pulling this share of the screen height gives the loudest roll
const crashLevel = 0.5; // a roll that is at least this loud ends in a crash

// The fingers that are in the middle of a gesture: pointer id -> its gesture.
// Every finger has its own id, so several gestures can go on at the same time.
const activeGestures = new Map();

window.addEventListener("pointermove", (event) => {
  activeGestures.get(event.pointerId)?.move(event);
});

window.addEventListener("pointerup", (event) => endGesture(event.pointerId, event));
window.addEventListener("pointercancel", (event) => endGesture(event.pointerId));

// "liftEvent" is null if the phone or the game interrupted the gesture.
function endGesture(pointerId, liftEvent = null) {
  const gesture = activeGestures.get(pointerId);
  activeGestures.delete(pointerId);
  gesture?.end(liftEvent);
}

function endAllGestures() {
  for (const pointerId of [...activeGestures.keys()]) endGesture(pointerId);
}

// Starts a fill where the finger landed. Each new lane to the right plays the next tom.
// Returns the gesture: "step" tells how many toms have been played.
// onFinish(isComplete) is called once: at the last tom, or if the finger lifts before it.
function startFill(event, onFinish = () => {}) {
  const fill = {
    step: 0,
    move(moveEvent) {
      if (fill.step === fillDrums.length) return; // already complete
      const wantedStep = getFillStep(moveEvent.clientX);
      let time = audioContext.currentTime;
      // A fast finger can jump over a lane. Its tom is still played, slightly before the next.
      while (fill.step < wantedStep) {
        playDrum(fillDrums[fill.step], time);
        fill.step++;
        time += 0.05;
      }
      if (fill.step === fillDrums.length) onFinish(true);
    },
    end() {
      if (fill.step < fillDrums.length) onFinish(false);
    },
  };

  fill.move(event); // the first tom plays immediately
  activeGestures.set(event.pointerId, fill);
  return fill;
}

// Starts a cymbal roll. Its "level" goes from 0 (quiet) to 1 (loud) as the finger rises.
// onEnd(liftEvent, level) is called when the roll ends.
function startRoll(event, onEnd = () => {}) {
  const startY = event.clientY;
  // If the finger starts near the top, a shorter pull is enough.
  const fullPull = Math.min(window.innerHeight * pullShare, startY * 0.8);
  const sound = playRoll();
  const roll = {
    pointerId: event.pointerId,
    level: 0,
    isHeld: true,
    move(moveEvent) {
      const pulled = (startY - moveEvent.clientY) / fullPull;
      roll.level = Math.min(1, Math.max(0, pulled));
      sound.setLevel(roll.level);
    },
    end(liftEvent) {
      roll.isHeld = false;
      sound.stop();
      if (liftEvent && roll.level >= crashLevel) playDrum("crash");
      onEnd(liftEvent, roll.level);
    },
  };

  activeGestures.set(event.pointerId, roll);
  return roll;
}

// How many toms should have been played when the finger is at this point.
function getFillStep(x) {
  const nextLanes = [lanes.hihat, lanes.crash];
  return 1 + nextLanes.filter((lane) => x >= lane.left + lane.width * tomPoint).length;
}
