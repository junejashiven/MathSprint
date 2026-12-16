
import React, { useState } from "react";
import { getAdaptiveLevel, recordAdaptiveResult } from "../lib/adaptive";
import { saveHighScore } from "../lib/highscores";

const COLORS = ["#38bdf8", "#a78bfa", "#fb7185", "#4ade80", "#facc15"];
const ALL_OPS = ["+", "−", "×", "÷"];

function calculate(a, op, b) {
  if (op === "+") return a + b;
  if (op === "−") return a - b;
  if (op === "×") return a * b;
  if (op === "÷") return b === 0 ? null : a / b;
  return null;
}

function makePuzzle(level, fun) {
  const cap = [15, 25, 40][level - 1];

  for (let tries = 0; tries < 5000; tries++) {
    const numbers = Array.from(
      { length: 5 },
      () => 1 + Math.floor(Math.random() * 9)
    );

    const ops = Array.from(
      { length: 4 },
      () => {
        const allowed = fun ? ["+", "−"] : ALL_OPS;
        return allowed[Math.floor(Math.random() * allowed.length)];
      }
    );

    let result = numbers[0];

    for (let i = 0; i < ops.length; i++) {
      result = calculate(result, ops[i], numbers[i + 1]);
      if (result === null) break;
    }

    if (
      result !== null &&
      Number.isInteger(result) &&
      result > 0 &&
      result <= cap
    ) {
      return { numbers, target: result };
    }
  }

  return {
    numbers: [1, 2, 3, 4, 5],
    target: 15
  };
}

const WEDGES = [
  { p: "160,18 282,88 160,160", x: 207, y: 83, color: "#050505" },
  { p: "282,88 282,232 160,160", x: 231, y: 159, color: COLORS[0] },
  { p: "282,232 160,302 160,160", x: 207, y: 237, color: COLORS[1] },
  { p: "160,302 38,232 160,160", x: 113, y: 237, color: COLORS[2] },
  { p: "38,232 38,88 160,160", x: 89, y: 159, color: COLORS[3] },
  { p: "38,88 160,18 160,160", x: 113, y: 83, color: COLORS[4] }
];

export default function AdSumudi({ onReward } = {}) {
  const [level, setLevel] = useState(1);
  const [fun, setFun] = useState(false);
  const [puzzle, setPuzzle] = useState(() => makePuzzle(1, false));
  const [numbers, setNumbers] = useState(() => [...puzzle.numbers]);
  const [firstPick, setFirstPick] = useState(null);
  const [operation, setOperation] = useState(null);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [message, setMessage] = useState("");
  const [won, setWon] = useState(false);

  function startPuzzle(nextLevel, nextFun) {
    const next = makePuzzle(nextLevel, nextFun);

    setLevel(nextLevel);
    setFun(nextFun);
    setPuzzle(next);
    setNumbers([...next.numbers]);
    setFirstPick(null);
    setOperation(null);
    setMessage("");
    setWon(false);
  }

  function pickNumber(index) {
    if (won || numbers[index] === null) return;

    if (firstPick === null) {
      setFirstPick(index);
      setMessage("");
      return;
    }

    if (operation === null) {
      setMessage("");
      return;
    }

    if (index === firstPick) {
      setMessage("");
      return;
    }

    const a = numbers[firstPick];
    const b = numbers[index];
    const answer = calculate(a, operation, b);

    if (answer === null) {
      setMessage("");
      return;
    }

    const rounded = Math.round(answer * 100) / 100;

    const updatedNumbers = numbers.map((value, i) => {
      if (i === firstPick) return null;
      if (i === index) return rounded;
      return value;
    });

    setNumbers(updatedNumbers);
    setFirstPick(null);
    setOperation(null);
    setMessage("");

    if (Math.abs(rounded - puzzle.target) < 0.000001) {
      setScore(s => { const n = s + 1; if (onReward) onReward(5, 2); recordAdaptiveResult("adsumudi", true); saveHighScore("AdSumudi", n); return n; });
      setWon(true);
    }
  }

  function pickSign(sign) {
    if (firstPick === null || won) return;

    setOperation(sign);
    setMessage("");
  }

  function next() {
    const nextPuzzle = makePuzzle(level, fun);

    setPuzzle(nextPuzzle);
    setNumbers([...nextPuzzle.numbers]);
    setFirstPick(null);
    setOperation(null);
    setMessage("");
    setWon(false);
    setRound(r => r + 1);
  }

  return (
    <div className="game-board adsumudi-game">
      <style>{`
        .adsumudi-game {
          overflow: hidden;
        }

        .adsumudi-toolbar {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .adsumudi-settings {
          display: flex;
          align-items: end;
          justify-content: center;
          flex-wrap: wrap;
          gap: 12px;
        }

        .adsumudi-settings label {
          display: flex;
          flex-direction: column;
          gap: 6px;
          color: #94a3b8;
          font-size: 12px;
          font-weight: 800;
        }

        .adsumudi-settings select,
        .adsumudi-mode {
          min-height: 40px;
          border: 1px solid #38bdf855;
          border-radius: 9px;
          padding: 8px 12px;
          background: #101a35;
          color: white;
          font: inherit;
        }

        .adsumudi-mode {
          cursor: pointer;
          font-weight: 800;
        }

        .adsumudi-mode.active {
          background: #164e36;
          border-color: #4ade80;
          color: #bbf7d0;
        }

        .adsumudi-board-wrap {
          width: min(100%, 470px);
          margin: 14px auto 4px;
        }

        .adsumudi-hexagon {
          display: block;
          width: 100%;
          height: auto;
        }

        .adsumudi-title {
          fill: white;
          text-anchor: middle;
          font-family: Orbitron, sans-serif;
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 1px;
        }

        .adsumudi-level {
          fill: #cbd5e1;
          text-anchor: middle;
          font-size: 9px;
          font-weight: 800;
        }

        .adsumudi-number {
          fill: #09111f;
          text-anchor: middle;
          font-family: Orbitron, sans-serif;
          font-size: 29px;
          font-weight: 900;
          cursor: pointer;
          user-select: none;
        }

        .adsumudi-number.selected {
          fill: #facc15;
          stroke: white;
          stroke-width: 1px;
          paint-order: stroke;
        }

        .adsumudi-target-label {
          fill: #94a3b8;
          text-anchor: middle;
          font-size: 9px;
          font-weight: 900;
        }

        .adsumudi-target {
          fill: #facc15;
          text-anchor: middle;
          font-family: Orbitron, sans-serif;
          font-size: 24px;
          font-weight: 900;
        }

        .adsumudi-instructions {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          text-align: center;
          margin: 12px 0;
        }

        .adsumudi-instructions strong {
          color: #f8fafc;
          font-family: Orbitron, sans-serif;
        }

        .adsumudi-instructions span {
          color: #94a3b8;
          font-size: 12px;
        }

        .adsumudi-operations {
          display: flex;
          justify-content: center;
          gap: 10px;
          margin-top: 15px;
        }

        .adsumudi-operations button {
          min-width: 54px;
          min-height: 48px;
          font-size: 23px;
        }

        .adsumudi-operations button:disabled {
          opacity: .4;
          cursor: not-allowed;
        }

        .adsumudi-game .game-actions {
          display: flex;
          justify-content: center;
          gap: 10px;
        }

        @media(max-width: 520px) {
          .adsumudi-game {
            padding: 16px;
          }
        }
      `}</style>

      <div className="adsumudi-toolbar">
        <div className="game-stats">
          <span>⭐ Score: {score}</span>
          <span>ROUND {round}</span>
        </div>

        <div className="adsumudi-settings">
          <label>
            Difficulty
            <select
              value={level}
              onChange={e => startPuzzle(Number(e.target.value), fun)}
            >
              <option value="1">Level 1 · up to 15</option>
              <option value="2">Level 2 · up to 25</option>
              <option value="3">Level 3 · up to 40</option>
            </select>
          </label>

          <button
            className={fun ? "adsumudi-mode active" : "adsumudi-mode"}
            onClick={() => startPuzzle(level, !fun)}
          >
            {fun ? "✓ Fun Mode" : "Fun Mode"}
          </button>
        </div>
      </div>

      <div className="adsumudi-board-wrap">
        <svg
          className="adsumudi-hexagon"
          viewBox="0 0 320 320"
          role="img"
          aria-label="Adsumudi number hexagon"
        >
          <g transform="rotate(60 160 160)">
            {WEDGES.map((w, i) => (
              <polygon
                key={i}
                points={w.p}
                fill={w.color}
                stroke="#0b1020"
                strokeWidth="3"
              />
            ))}

            <g transform="rotate(-60 207 52)">
              <text x="207" y="48" className="adsumudi-title">
                ADSUMUDI
              </text>
              <text x="207" y="64" className="adsumudi-level">
                LEVEL {level}{fun ? " · FUN" : ""}
              </text>
            </g>

            {WEDGES.slice(1).map((w, i) => (
              <g
                key={i}
                transform={`rotate(-60 ${w.x} ${w.y})`}
              >
                {numbers[i] !== null && (
                  <text
                    x={w.x}
                    y={w.y + 8}
                    className={
                      firstPick === i
                        ? "adsumudi-number selected"
                        : "adsumudi-number"
                    }
                    role="button"
                    tabIndex="0"
                    onClick={() => pickNumber(i)}
                    onKeyDown={e => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pickNumber(i);
                      }
                    }}
                  >
                    {numbers[i]}
                  </text>
                )}
              </g>
            ))}
          </g>

          <circle
            cx="160"
            cy="160"
            r="48"
            fill="#090d1c"
            stroke="white"
            strokeWidth="4"
          />

          <circle
            cx="160"
            cy="160"
            r="41"
            fill="none"
            stroke="#facc15"
            strokeWidth="2"
          />

          <text
            x="160"
            y="148"
            className="adsumudi-target-label"
          >
            TARGET
          </text>

          <text
            x="160"
            y="176"
            className="adsumudi-target"
          >
            {puzzle.target}
          </text>
        </svg>
      </div>

      <div className="adsumudi-instructions">
        <strong>Make the target!</strong>
        <span>
          Select a number, choose an operation, then select another number.
        </span>
      </div>

      <div className="adsumudi-operations">
        {(fun ? ["+", "−"] : ALL_OPS).map(op => (
          <button
            key={op}
            className="operator-button"
            disabled={firstPick === null || won}
            aria-pressed={operation === op}
            onClick={() => pickSign(op)}
            style={
              operation === op
                ? { outline: "3px solid #facc15" }
                : undefined
            }
          >
            {op}
          </button>
        ))}
      </div>

      <div className="game-actions">
        <button
          className="secondary-button"
          disabled={won}
          onClick={() => {
            setFirstPick(null);
            setOperation(null);
            setMessage("");
          }}
        >
          Clear Selection
        </button>
      </div>

      {won && (
        <button
          className="secondary-button next-button"
          onClick={next}
        >
          Next puzzle →
        </button>
      )}

      <p className="game-hint">
        {fun
          ? "Fun Mode uses addition and subtraction only."
          : "Use +, −, × and ÷. Each operation happens immediately."}
      </p>
    </div>
  );
}
