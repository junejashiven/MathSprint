export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem("ms_progress") || "{}");
  } catch {
    return {};
  }
}

export function saveProgress(data) {
  localStorage.setItem("ms_progress", JSON.stringify(data));
}

export function recordPlaySession() {
  const p = loadProgress();
  const today = new Date().toISOString().slice(0, 10);
  const last = p.lastPlayDate || null;
  let streak = p.streak || 0;

  if (last === today) {
    // already counted today
  } else {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    streak = last === yesterday ? streak + 1 : 1;
    p.lastPlayDate = today;
    p.streak = streak;
    p.bestStreak = Math.max(p.bestStreak || 0, streak);
  }

  p.gamesPlayed = (p.gamesPlayed || 0) + 1;
  const badges = new Set(p.badges || []);
  if (p.gamesPlayed >= 1) badges.add("first_game");
  if (p.gamesPlayed >= 10) badges.add("ten_games");
  if (p.gamesPlayed >= 50) badges.add("fifty_games");
  if ((p.streak || 0) >= 3) badges.add("streak_3");
  if ((p.streak || 0) >= 7) badges.add("streak_7");
  if ((p.bestStreak || 0) >= 14) badges.add("streak_14");
  p.badges = Array.from(badges);
  saveProgress(p);
  return p;
}

export function recordAssignmentComplete() {
  const p = loadProgress();
  p.assignmentsDone = (p.assignmentsDone || 0) + 1;
  const badges = new Set(p.badges || []);
  if (p.assignmentsDone >= 1) badges.add("first_assignment");
  if (p.assignmentsDone >= 5) badges.add("five_assignments");
  if (p.assignmentsDone >= 20) badges.add("twenty_assignments");
  p.badges = Array.from(badges);
  saveProgress(p);
  return p;
}

export const BADGE_INFO = {
  first_game: { name: "First Game", emoji: "🎮" },
  ten_games: { name: "10 Games", emoji: "🔥" },
  fifty_games: { name: "50 Games", emoji: "💎" },
  streak_3: { name: "3-Day Streak", emoji: "📅" },
  streak_7: { name: "7-Day Streak", emoji: "🏆" },
  streak_14: { name: "14-Day Streak", emoji: "👑" },
  first_assignment: { name: "First Assignment", emoji: "📝" },
  five_assignments: { name: "5 Assignments", emoji: "📚" },
  twenty_assignments: { name: "20 Assignments", emoji: "🎓" },
};
