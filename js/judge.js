// Decides how accurate each tap was and counts the points.

// The first grade whose limit (in seconds, early or late) is not exceeded is given.
const hitGrades = [
  { name: "Täydellinen", limit: 0.045, points: 100, color: "#f4f0fa" },
  { name: "Hyvä",        limit: 0.090, points: 60,  color: "#7ee787" },
  { name: "Sinne päin",  limit: 0.135, points: 30,  color: "#ffc83d" },
];
const missGrade = { name: "Huti", points: 0, color: "#ff8a8a" };
const widestLimit = hitGrades[hitGrades.length - 1].limit;

let noteGrades = new Map(); // judged notes: note -> its grade
let score = 0;

function resetScore() {
  noteGrades = new Map();
  score = 0;
}

function getMaxScore() {
  return drumNotes.length * hitGrades[0].points;
}

// Finds the closest unplayed note of this drum and grades the tap.
// Returns null when there is no note nearby: extra hits are free fun.
function judgeTap(drum, tapSongTime) {
  let closest = null;
  let smallestError = Infinity;

  for (const note of drumNotes) {
    if (note.drum !== drum || noteGrades.has(note)) continue;
    const error = Math.abs(tapSongTime - note.time);
    if (error < smallestError) {
      closest = note;
      smallestError = error;
    }
  }

  const grade = hitGrades.find((candidate) => smallestError <= candidate.limit);
  if (!grade) return null;

  noteGrades.set(closest, grade);
  score += grade.points;
  return grade;
}

// Marks the notes that were not played in time, and returns them.
function collectMissedNotes(songTime) {
  const missed = drumNotes.filter(
    (note) => !noteGrades.has(note) && songTime - note.time > widestLimit
  );
  for (const note of missed) noteGrades.set(note, missGrade);
  return missed;
}
