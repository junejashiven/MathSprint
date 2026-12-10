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
    icon: "⬡",
    color: "#38bdf8",
    status: "Ready",
  },
  {
    name: "Number Blitz",
    description: "Solve as many questions as possible in 60 seconds!",
    icon: "⚡",
    color: "#facc15",
    status: "Ready",
  },
  {
    name: "Fraction Frenzy",
    description: "Master fractions with fast calculations!",
    icon: "🍕",
    color: "#fb7185",
    status: "Ready",
  },
  {
    name: "Equation Builder",
    description: "Build equations and solve challenges!",
    icon: "🧩",
    color: "#a78bfa",
    status: "Ready",
  },
  {
    name: "Math Tower",
    description: "Climb the tower by answering correctly!",
    icon: "🏰",
    color: "#4ade80",
    status: "Ready",
  },
  {
    name: "Speed Round",
    description: "Test your mental math speed!",
    icon: "🏁",
    color: "#fb923c",
    status: "Ready",
  },
];

export default function App() {
  const [selectedGame, setSelectedGame] = useState(null);
  const [showClassroom, setShowClassroom] = useState(false);
  const [role, setRole] = useState("student");

  function openClassroom(selectedRole) {
    setRole(selectedRole);
    setSelectedGame(null);
    setShowClassroom(true);
  }

  function goHome() {
    setSelectedGame(null);
    setShowClassroom(false);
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
                    onClick={() => setSelectedGame(game.name)}
                    style={{ "--game-color": game.color }}
                  >
                    <div className="game-icon">{game.icon}</div>
                    <h3>{game.name}</h3>
                    <p>{game.description}</p>
                    <span className="game-status">▶ PLAY NOW</span>
                  </button>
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