import React, { useState } from "react";
import AdSumudi from "./games/AdSumudi";
import NumberBlitz from "./games/NumberBlitz";
import FractionFrenzy from "./games/FractionFrenzy";
import EquationBuilder from "./games/EquationBuilder";
import MathTower from "./games/MathTower";
import SpeedRound from "./games/SpeedRound";
import Classroom from "./Classroom";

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
    setPasswordRequired(false);
    setPendingGame(null);
    setArcadePassword("");
    setMessage("");
  }

  async function openGame(gameName) {
    setMessage("");
    setBusy(true);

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
    switch (selectedGame) {
      case "AdSumudi":
        return <AdSumudi />;
      case "Number Blitz":
        return <NumberBlitz />;
      case "Fraction Frenzy":
        return <FractionFrenzy />;
      case "Equation Builder":
        return <EquationBuilder />;
      case "Math Tower":
        return <MathTower />;
      case "Speed Round":
        return <SpeedRound />;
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
          <button onClick={goHome}>Arcade</button>
          <button onClick={() => openClassroom("student")}>
            Student
          </button>
          <button onClick={() => openClassroom("teacher")}>
            Teacher
          </button>
        </div>
      </nav>

      <main className="main-content">
        {showClassroom ? (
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
          </>
        )}
      </main>

      <footer>
        <p>⚡ MathSprint Arcade · Learn. Play. Improve.</p>
      </footer>
    </div>
  );
}