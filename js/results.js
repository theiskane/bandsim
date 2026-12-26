// The result screen after the song.

// The first comment whose share of the maximum score is reached is shown.
const crowdComments = [
  { share: 1,    text: "Täydellinen keikka! Rumpukone irtisanoutui häpeissään." },
  { share: 0.85, text: "Yleisö villiintyi! Joku heitti lavalle sukan. Vain yhden." },
  { share: 0.65, text: "Kova veto! Basisti hymyili ensimmäistä kertaa vuosiin." },
  { share: 0.4,  text: "Ihan hyvä! Yleisö nyökytteli, osa jopa tahdissa." },
  { share: 0.15, text: "Bändi kutsuu tätä jazziksi." },
  { share: 0,    text: "Yleisö luuli tätä soundcheckiksi." },
];

const resultScreen = document.getElementById("result-screen");
const replayButton = document.getElementById("replay-button");
const homeButton = document.getElementById("home-button");

function showResults() {
  collectMissedNotes(Infinity); // make sure that every note has a grade

  const share = score / getMaxScore();
  const comment = crowdComments.find((candidate) => share >= candidate.share);
  const hits = drumNotes.length - countGrade(missGrade);
  const hitPercent = Math.floor((hits / drumNotes.length) * 100);

  document.getElementById("result-comment").textContent = comment.text;
  document.getElementById("result-score").textContent = `${score} / ${getMaxScore()}`;
  document.getElementById("result-hits").textContent =
    `Osuit ${hits}/${drumNotes.length} nuottiin (${hitPercent} %)`;

  // One row for each grade: its name and how many times it was given.
  const rows = [...hitGrades, missGrade].map((grade) => {
    const row = document.createElement("li");
    const name = document.createElement("span");
    const count = document.createElement("span");
    name.textContent = grade.name;
    name.style.color = grade.color;
    count.textContent = countGrade(grade);
    row.append(name, count);
    return row;
  });
  document.getElementById("result-grades").replaceChildren(...rows);

  resultScreen.hidden = false;
  lockButtons();
}

function countGrade(grade) {
  return [...noteGrades.values()].filter((given) => given === grade).length;
}

// A last drum hit must not press a button by accident.
function lockButtons() {
  for (const button of [replayButton, homeButton]) {
    button.disabled = true;
    setTimeout(() => { button.disabled = false; }, 1000);
  }
}
