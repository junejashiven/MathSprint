// Adaptive difficulty based on recent performance (local)
export function getAdaptiveLevel(gameKey = "default") {
  try {
    const raw = localStorage.getItem("ms_adaptive") || "{}";
    const data = JSON.parse(raw);
    const g = data[gameKey] || { correct: 0, wrong: 0, level: 1 };
    return Math.min(5, Math.max(1, g.level || 1));
  } catch {
    return 1;
  }
}

export function recordAdaptiveResult(gameKey, correct) {
  try {
    const raw = localStorage.getItem("ms_adaptive") || "{}";
    const data = JSON.parse(raw);
    const g = data[gameKey] || { correct: 0, wrong: 0, level: 1 };
    if (correct) g.correct += 1;
    else g.wrong += 1;
    const total = g.correct + g.wrong;
    if (total >= 3) {
      const rate = g.correct / total;
      if (rate >= 0.8 && g.level < 5) g.level += 1;
      if (rate <= 0.4 && g.level > 1) g.level -= 1;
      g.correct = 0;
      g.wrong = 0;
    }
    data[gameKey] = g;
    localStorage.setItem("ms_adaptive", JSON.stringify(data));
    return g.level;
  } catch {
    return 1;
  }
}
