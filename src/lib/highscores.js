export function loadHighScores() {
  try {
    return JSON.parse(localStorage.getItem("ms_highscores") || "{}");
  } catch {
    return {};
  }
}

export function saveHighScore(game, score) {
  const all = loadHighScores();
  const prev = Number(all[game] || 0);
  if (score > prev) {
    all[game] = score;
    all.updatedAt = new Date().toISOString();
    localStorage.setItem("ms_highscores", JSON.stringify(all));
    return true;
  }
  return false;
}

export function getHighScore(game) {
  return Number(loadHighScores()[game] || 0);
}
