// Decides how accurate each tap was and counts the points.

// The first grade whose limit (in seconds, early or late) is not exceeded is given.
const hitGrades = [
  { name: "Täydellinen", limit: 0.045, points: 100, color: "#f4f0fa" },
  { name: "Hyvä",        limit: 0.090, points: 60,  color: "#7ee787" },
  { name: "Sinne päin",  limit: 0.135, points: 30,  color: "#ffc83d" },
];
const missGrade = { name: "Huti", points: 0, color: "#ff8a8a" };
const widestLimit = hitGrades[hitGrades.length - 1].limit;

const partialGrade = hitGrades[hitGrades.length - 1]; // the best grade for a half-done gesture
const releaseLeniency = 3; // lifting a finger in time is harder, so its limits are wider
const pointsFactor = { tap: 1, swipe: 2, roll: 2, release: 2 }; // gestures are worth more
const swipeSeconds = 1; // a swipe must be finished this soon after its note

let noteGrades = new Map();   // judged notes: note -> its grade
let activeSwipes = new Map(); // swipes in progress: note -> the grade of their start
let score = 0;

function resetScore() {
  noteGrades = new Map();
  activeSwipes = new Map();
  score = 0;
}

function getMaxScore() {
  return drumNotes.reduce((sum, note) => sum + getPoints(note, hitGrades[0]), 0);
}

// Finds the closest unplayed note of this drum and grades the timing of the tap.
// Returns null when there is no note nearby: extra hits are free fun.
function findNote(drum, tapSongTime) {
  let closest = null;
  let smallestError = Infinity;

  for (const note of drumNotes) {
    if (note.drum !== drum || note.type === "release") continue;
    if (noteGrades.has(note) || activeSwipes.has(note)) continue;
    const error = Math.abs(tapSongTime - note.time);
    if (error < smallestError) {
      closest = note;
      smallestError = error;
    }
  }

  const grade = gradeTiming(smallestError);
  return grade ? { note: closest, grade } : null;
}

// Leniency 3 means three times as wide limits. Returns undefined if the error is too big.
function gradeTiming(error, leniency = 1) {
  return hitGrades.find((candidate) => error <= candidate.limit * leniency);
}

// Grades the end of a roll. The best grades also need the finger to be pulled up.
function gradeRelease(release, liftSongTime, level) {
  let grade = gradeTiming(Math.abs(liftSongTime - release.time), releaseLeniency) ?? missGrade;
  if (level < crashLevel && grade.points > partialGrade.points) grade = partialGrade;
  giveGrade(release, grade);
  return grade;
}

function giveGrade(note, grade) {
  noteGrades.set(note, grade);
  score += getPoints(note, grade);
}

function getPoints(note, grade) {
  return grade.points * pointsFactor[note.type];
}

// A swipe gets its grade only when it ends, but the timing is taken from its start.
function beginSwipe(note, startGrade) {
  activeSwipes.set(note, startGrade);
}

// Returns the final grade, or null if the swipe already had one.
function finishSwipe(note, isComplete) {
  const startGrade = activeSwipes.get(note);
  if (!startGrade) return null;

  const grade = isComplete ? startGrade : partialGrade;
  activeSwipes.delete(note);
  giveGrade(note, grade);
  return grade;
}

// Finds the swipes that were started but not finished in time.
function findLateSwipes(songTime) {
  return [...activeSwipes.keys()].filter((note) => songTime - note.time > swipeSeconds);
}

// Marks the notes that were not played in time, and returns them.
function collectMissedNotes(songTime) {
  const missed = drumNotes.filter((note) => {
    const limit = note.type === "release" ? widestLimit * releaseLeniency : widestLimit;
    return !noteGrades.has(note) && !activeSwipes.has(note) && songTime - note.time > limit;
  });
  for (const note of missed) giveGrade(note, missGrade);
  return missed;
}
