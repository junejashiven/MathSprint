import React, { useState } from "react";
import AdSumudi from "./games/AdSumudi";
import NumberBlitz from "./games/NumberBlitz";
import FractionFrenzy from "./games/FractionFrenzy";
import EquationBuilder from "./games/EquationBuilder";
import MathTower from "./games/MathTower";
import SpeedRound from "./games/SpeedRound";
import Classroom from "./Classroom";
import { recordPlaySession, loadProgress, BADGE_INFO } from "./lib/progress";
import { isSoundOn, setSoundOn, sfxClick, sfxReward } from "./lib/sound";
import { loadHighScores } from "./lib/highscores";

const games = [
  {
    name: "AdSumudi",
    description: "Combine numbers to reach the target!",
    icon: "➕",
    color: "#38bdf8",
  },
  {
    name: "Number Blitz",
    description: "Solve as many questions as possible in 60 seconds!",
    icon: "⚡",
    color: "#facc15",
  },
  {
    name: "Fraction Frenzy",
    description: "Master fractions with fast calculations!",
    icon: "🕒",
    color: "#fb7185",
  },
  {
    name: "Equation Builder",
    description: "Build equations and solve challenges!",
    icon: "🧩",
    color: "#a78bfa",
  },
  {
    name: "Math Tower",
    description: "Climb the tower by answering correctly!",
    icon: "🏰",
    color: "#4ade80",
  },
  {
    name: "Speed Round",
    description: "Test your mental math speed!",
    icon: "🚀",
    color: "#fb923c",
  },
];

async function api(path, options = {}) {
  const response = await fetch("/api/" + path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

export default function App() {
  const [selectedGame, setSelectedGame] = useState(null);
  const [showClassroom, setShowClassroom] = useState(false);
  const [role, setRole] = useState("student");

  const [passwordRequired, setPasswordRequired] = useState(false);
  const [arcadePassword, setArcadePassword] = useState("");
  const [pendingGame, setPendingGame] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [practiceMode, setPracticeMode] = useState(true); // practice = no pressure, still earns arcade XP
  const [soundOn, setSoundOnState] = useState(() => isSoundOn());
  const [progress, setProgress] = useState(() => loadProgress());
  const [showBadges, setShowBadges] = useState(false);
  const [highScores, setHighScores] = useState(() => loadHighScores());
  const [arcadeProfile, setArcadeProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ms_arcade_profile") || '{"xp":0,"coins":50,"inventory":[],"equipped":{}}');
    } catch {
      return { xp: 0, coins: 50, inventory: [], equipped: {} };
    }
  });

  function addArcadeRewards(xp, coins) {
    const mult = practiceMode ? 1 : 1.25;
    const awardedXp = Math.round(xp * mult);
    const awardedCoins = Math.round(coins * mult);
    setArcadeProfile((prev) => {
      const next = {
        ...prev,
        xp: (prev.xp || 0) + awardedXp,
        coins: (prev.coins || 0) + awardedCoins,
        inventory: prev.inventory || [],
        equipped: prev.equipped || {},
      };
      next.level = Math.floor(next.xp / 100) + 1;
      localStorage.setItem("ms_arcade_profile", JSON.stringify(next));
      setMessage(`+${awardedXp} XP  ·  +${awardedCoins} coins`);
      sfxReward();
      return next;
    });
  }

  const SHOP_ITEMS = [
    { id: "hat_neon", name: "Neon Cap", type: "hat", cost: 30, emoji: "🧢" },
    { id: "hat_crown", name: "Pixel Crown", type: "hat", cost: 80, emoji: "👑" },
    { id: "pet_fox", name: "Pixel Fox", type: "pet", cost: 90, emoji: "🦊" },
    { id: "pet_bot", name: "Math Bot", type: "pet", cost: 120, emoji: "🤖" },
    { id: "outfit_jacket", name: "Arcade Jacket", type: "outfit", cost: 100, emoji: "🧥" },
    { id: "outfit_hero", name: "Hero Suit", type: "outfit", cost: 150, emoji: "🦸" },
    { id: "acc_badge", name: "Lightning Badge", type: "accessory", cost: 40, emoji: "⚡" },
    { id: "acc_glasses", name: "Smart Glasses", type: "accessory", cost: 55, emoji: "🕶️" },
  ];

  function buyItem(item) {
    setArcadeProfile((prev) => {
      const inv = prev.inventory || [];
      if (inv.includes(item.id)) {
        setMessage("You already own this!");
        return prev;
      }
      if ((prev.coins || 0) < item.cost) {
        setMessage("Not enough coins");
        return prev;
      }
      const next = {
        ...prev,
        coins: (prev.coins || 0) - item.cost,
        inventory: [...inv, item.id],
        equipped: prev.equipped || {},
      };
      localStorage.setItem("ms_arcade_profile", JSON.stringify(next));
      setMessage(`Bought ${item.emoji} ${item.name}!`);
      return next;
    });
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundOnState(next);
    if (next) sfxClick();
  }

  function equipItem(item) {
    setArcadeProfile((prev) => {
      const inv = prev.inventory || [];
      if (!inv.includes(item.id)) return prev;
      const next = {
        ...prev,
        equipped: { ...(prev.equipped || {}), [item.type]: item.id },
      };
      localStorage.setItem("ms_arcade_profile", JSON.stringify(next));
      setMessage(`Equipped ${item.emoji} ${item.name}`);
      return next;
    });
  }

  function openClassroom(selectedRole) {
    setRole(selectedRole);
    setSelectedGame(null);
    setShowClassroom(true);
    setPasswordRequired(false);
    setMessage("");
  }

  function goHome() {
    setSelectedGame(null);
    setShowClassroom(false);
    setShowShop(false);
    setShowBadges(false);
    setPasswordRequired(false);
    setHighScores(loadHighScores());
    setPendingGame(null);
    setArcadePassword("");
    setMessage("");
  }

  async function openGame(gameName) {
    setMessage("");
    setBusy(true);
    sfxClick();
    setProgress(recordPlaySession());

    try {
      const status = await api("arcade-status");

      if (status.enabled && !status.unlocked) {
        setPendingGame(gameName);
        setPasswordRequired(true);
        setArcadePassword("");
        setSelectedGame(null);
        setShowClassroom(false);
        return;
      }

      setSelectedGame(gameName);
      setShowClassroom(false);
      setPasswordRequired(false);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function unlockArcade(event) {
    event.preventDefault();

    if (!arcadePassword.trim()) {
      setMessage("Please enter the Arcade password.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await api("arcade-unlock", {
        method: "POST",
        body: JSON.stringify({ password: arcadePassword }),
      });

      setPasswordRequired(false);
      setSelectedGame(pendingGame);
      setPendingGame(null);
      setArcadePassword("");
    } catch (error) {
      setMessage(error.message || "Incorrect password.");
    } finally {
      setBusy(false);
    }
  }

  function cancelUnlock() {
    setPasswordRequired(false);
    setPendingGame(null);
    setArcadePassword("");
    setMessage("");
  }

  function renderGame() {
    const reward = (xp, coins) => addArcadeRewards(xp, coins);
    switch (selectedGame) {
      case "AdSumudi":
        return <AdSumudi onReward={reward} />;
      case "Number Blitz":
        return <NumberBlitz onReward={reward} />;
      case "Fraction Frenzy":
        return <FractionFrenzy onReward={reward} />;
      case "Equation Builder":
        return <EquationBuilder onReward={reward} />;
      case "Math Tower":
        return <MathTower onReward={reward} />;
      case "Speed Round":
        return <SpeedRound onReward={reward} />;
      default:
        return null;
    }
  }

  return (
    <div className="app">
      <nav className="navbar">
        <button className="logo" onClick={goHome}>
          ⚡ MathSprint
        </button>

        <div className="nav-links">
          <span style={{ opacity: 0.85, marginRight: 8 }}>
            Lv {Math.floor((arcadeProfile.xp || 0) / 100) + 1} · {arcadeProfile.xp || 0} XP · {arcadeProfile.coins || 0} 🪙
            {(progress.streak || 0) > 0 ? ` · 🔥 ${progress.streak}d` : ""}
          </span>
          <button onClick={goHome}>Arcade</button>
          <button onClick={() => { setShowShop(true); setShowBadges(false); setSelectedGame(null); setShowClassroom(false); setPasswordRequired(false); }}>Shop</button>
          <button onClick={() => { setShowBadges(true); setShowShop(false); setSelectedGame(null); setShowClassroom(false); }}>Badges</button>
          <button onClick={toggleSound} title="Sound">{soundOn ? "🔊" : "🔇"}</button>
          <button onClick={() => openClassroom("student")}>
            Student
          </button>
          <button onClick={() => openClassroom("teacher")}>
            Teacher
          </button>
        </div>
      </nav>

      <main className="main-content">
        {showBadges ? (
          <section className="classroom">
            <button className="secondary-button" onClick={() => setShowBadges(false)}>← Back to Arcade</button>
            <h1>🏅 Badges & Streaks</h1>
            <p className="game-hint">Play daily to build your streak. Earn badges from games and assignments.</p>
            <p style={{ margin: "12px 0" }}>
              Current streak: <strong>{progress.streak || 0} day(s)</strong>
              {" · "}Best: <strong>{progress.bestStreak || 0}</strong>
              {" · "}Games played: <strong>{progress.gamesPlayed || 0}</strong>
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
              {Object.entries(BADGE_INFO).map(([id, info]) => {
                const owned = (progress.badges || []).includes(id);
                return (
                  <div key={id} className="assignment" style={{ textAlign: "center", opacity: owned ? 1 : 0.45 }}>
                    <div style={{ fontSize: "2rem" }}>{info.emoji}</div>
                    <strong>{info.name}</strong>
                    <div className="game-hint">{owned ? "Unlocked" : "Locked"}</div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : showShop ? (
          <section className="classroom">
            <button className="secondary-button" onClick={() => setShowShop(false)}>← Back to Arcade</button>
            <h1>🛒 Character Shop</h1>
            <p className="game-hint">Spend coins on hats, pets, outfits & accessories. Items stay on your account.</p>
            <p style={{ marginBottom: 16 }}>Your coins: <strong>{arcadeProfile.coins || 0} 🪙</strong></p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
              {SHOP_ITEMS.map((item) => {
                const owned = (arcadeProfile.inventory || []).includes(item.id);
                const equipped = (arcadeProfile.equipped || {})[item.type] === item.id;
                return (
                  <div key={item.id} className="assignment" style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "2rem" }}>{item.emoji}</div>
                    <strong>{item.name}</strong>
                    <div className="game-hint">{item.type}</div>
                    <div style={{ color: "#facc15", margin: "8px 0" }}>{item.cost} coins</div>
                    {owned ? (
                      <button className={equipped ? "primary-button" : "secondary-button"} onClick={() => equipItem(item)}>
                        {equipped ? "Equipped" : "Equip"}
                      </button>
                    ) : (
                      <button className="primary-button" disabled={(arcadeProfile.coins || 0) < item.cost} onClick={() => buyItem(item)}>
                        Buy
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <h3 style={{ marginTop: 24 }}>Your inventory</h3>
            <p>
              {(arcadeProfile.inventory || []).length === 0
                ? "Nothing yet — earn coins by completing assignments and playing games."
                : (arcadeProfile.inventory || []).map((id) => {
                    const it = SHOP_ITEMS.find((x) => x.id === id);
                    return it ? `${it.emoji} ${it.name}` : id;
                  }).join(" · ")}
            </p>

            <h3 style={{ marginTop: 16 }}>Equipped</h3>
            <p>
              {Object.keys(arcadeProfile.equipped || {}).length === 0
                ? "Nothing equipped"
                : Object.entries(arcadeProfile.equipped || {}).map(([type, id]) => {
                    const it = SHOP_ITEMS.find((x) => x.id === id);
                    return it ? `${type}: ${it.emoji} ${it.name}` : type;
                  }).join(" · ")}
            </p>
          </section>
        ) : showClassroom ? (
          <Classroom initialRole={role} />
        ) : passwordRequired ? (
          <section className="classroom">
            <h1>🔒 Arcade Locked</h1>
            <p>Your teacher has protected the MathSprint Arcade.</p>
            <p>Enter your teacher's Arcade password to continue.</p>

            <form onSubmit={unlockArcade}>
              <input
                className="answer-input"
                type="password"
                placeholder="Arcade password"
                value={arcadePassword}
                onChange={(event) =>
                  setArcadePassword(event.target.value)
                }
                autoComplete="current-password"
                required
              />

              <p>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={busy}
                >
                  {busy ? "Checking..." : "Unlock Arcade"}
                </button>
              </p>
            </form>

            {message && <p className="game-message">{message}</p>}

            <button className="secondary-button" onClick={cancelUnlock}>
              Back to Arcade
            </button>
          </section>
        ) : selectedGame ? (
          <div className="game-screen">
            <button className="back-button" onClick={goHome}>
              ← Back to Arcade
            </button>

            {renderGame()}
          </div>
        ) : (
          <>
            <section className="hero">
              <p className="eyebrow">WELCOME TO THE ARCADE</p>

              <h1>
                LEVEL UP YOUR <span>MATH SKILLS.</span>
              </h1>

              <p>
                Play games, beat challenges, and become a math champion.
              </p>

              <div style={{ marginTop: 14, display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  className={practiceMode ? "primary-button" : "secondary-button"}
                  onClick={() => setPracticeMode(true)}
                >
                  Practice mode
                </button>
                <button
                  className={!practiceMode ? "primary-button" : "secondary-button"}
                  onClick={() => setPracticeMode(false)}
                >
                  Challenge mode
                </button>
              </div>
              <p className="game-hint" style={{ marginTop: 8 }}>
                {practiceMode
                  ? "Practice: relaxed play. Still earns XP & coins. Does not affect school marks."
                  : "Challenge: adaptive difficulty ramps up faster. Still does not affect school marks."}
              </p>
            </section>

            <section className="games-section">
              <div className="section-heading">
                <h2>🎮 Game Arcade</h2>
                <span>{games.length} Games</span>
              </div>

              <div className="games-grid">
                {games.map((game) => (
                  <button
                    className="game-card"
                    key={game.name}
                    onClick={() => openGame(game.name)}
                    disabled={busy}
                    style={{ "--game-color": game.color }}
                  >
                    <div className="game-icon">{game.icon}</div>
                    <h3>{game.name}</h3>
                    <p>{game.description}</p>
                    <span className="game-status">▶ PLAY NOW</span>
                  </button>
                ))}
              </div>

              {message && <p className="game-message">{message}</p>}
            </section>

            <section className="games-section" style={{ marginTop: 24 }}>
              <div className="section-heading">
                <h2>🏆 High Scores</h2>
              </div>
              <div className="games-grid">
                {games.map((g) => (
                  <div className="game-card" key={"hs-" + g.name} style={{ "--game-color": g.color, cursor: "default" }}>
                    <div className="game-icon">{g.icon}</div>
                    <h3>{g.name}</h3>
                    <p style={{ fontSize: "1.4rem", fontWeight: 800, color: "#facc15" }}>
                      {highScores[g.name] || 0}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer>
        <p>⚡ MathSprint Arcade · Learn. Play. Improve.</p>
      </footer>
    </div>
  );
}