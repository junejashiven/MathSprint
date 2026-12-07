
import React, { useMemo, useState } from "react";

const COLORS = ["#38bdf8", "#a78bfa", "#fb7185", "#4ade80", "#facc15"];
const ALL_OPS = ["+", "−", "×", "÷"];

function calculate(tokens) {
  const values = [];
  const ops = [];
  const priority = { "+": 1, "-": 1, "*": 2, "/": 2 };

  const apply = () => {
    const op = ops.pop();
    const b = values.pop();
    const a = values.pop();

    if (op === "+") values.push(a + b);
    if (op === "-") values.push(a - b);
    if (op === "*") values.push(a * b);
    if (op === "/") values.push(a / b);
  };

  tokens.forEach(token => {
    if (typeof token === "number") {
      values.push(token);
    } else {
      const op = token === "×" ? "*" :
        token === "÷" ? "/" :
        token === "−" ? "-" : token;

      while (
        ops.length &&
        priority[ops[ops.length - 1]] >= priority[op]
      ) {
        apply();
      }

      ops.push(op);
    }
  });

  while (ops.length) apply();

  return values[0];
}

function makePuzzle(level, fun) {
  const cap = [15, 25, 40][level - 1];
  const allowed = fun ? ["+", "−"] : ALL_OPS;

  for (let tries = 0; tries < 5000; tries++) {
    const numbers = Array.from(
      { length: 5 },
      () => 1 + Math.floor(Math.random() * 9)
    );

    const signs = Array.from(
      { length: 4 },
      () => allowed[Math.floor(Math.random() * allowed.length)]
    );

    const tokens = [];

    numbers.forEach((n, i) => {
      tokens.push(n);
      if (i < 4) tokens.push(signs[i]);
    });

    const target = calculate(tokens);

    if (
      Number.isInteger(target) &&
      target > 0 &&
      target <= cap
    ) {
      return { numbers, target };
    }
  }

  if (fun) {
    return { numbers: [1, 2, 3, 4, 5], target: 15 };
  }

  return level === 1
    ? { numbers: [1, 2, 3, 4, 5], target: 15 }
    : level === 2
      ? { numbers: [2, 3, 4, 5, 6], target: 25 }
      : { numbers: [2, 3, 4, 5, 6], target: 40 };
}

const WEDGES = [
  { p: "160,18 282,88 160,160", x: 207, y: 83, color: "#050505" },
  { p: "282,88 282,232 160,160", x: 231, y: 159, color: COLORS[0] },
  { p: "282,232 160,302 160,160", x: 207, y: 237, color: COLORS[1] },
  { p: "160,302 38,232 160,160", x: 113, y: 237, color: COLORS[2] },
  { p: "38,232 38,88 160,160", x: 89, y: 159, color: COLORS[3] },
  { p: "38,88 160,18 160,160", x: 113, y: 83, color: COLORS[4] }
];

export default function AdSumudi() {
  const [level, setLevel] = useState(1);
  const [fun, setFun] = useState(false);
  const [puzzle, setPuzzle] = useState(() => makePuzzle(1, false));
  const [picked, setPicked] = useState([]);
  const [signs, setSigns] = useState([]);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [message, setMessage] = useState("");
  const [won, setWon] = useState(false);

  const needNumber = picked.length === signs.length;

  const shownExpression = useMemo(() =>
    picked.map((index, i) =>
      String(puzzle.numbers[index]) +
      (signs[i] ? " " + signs[i] + " " : "")
    ).join(""),
    [picked, signs, puzzle]
  );

  function newSettings(nextLevel, nextFun) {
    setLevel(nextLevel);
    setFun(nextFun);
    setPuzzle(makePuzzle(nextLevel, nextFun));
    setPicked([]);
    setSigns([]);
    setMessage("");
    setWon(false);
  }

  function pickNumber(index) {
    if (
      !needNumber ||
      won ||
      picked.includes(index) ||
      picked.length === 5
    ) return;

    setPicked(old => [...old, index]);
    setMessage("");
  }

  function pickSign(sign) {
    if (needNumber || won || signs.length === 4) return;

    setSigns(old => [...old, sign]);
    setMessage("");
  }

  function check() {
    if (picked.length !== 5 || signs.length !== 4) {
      setMessage("Use all five numbers and four operations!");
      return;
    }

    const tokens = [];

    picked.forEach((index, i) => {
      tokens.push(puzzle.numbers[index]);
      if (signs[i]) tokens.push(signs[i]);
    });

    const answer = calculate(tokens);

    if (Math.abs(answer - puzzle.target) < 0.000001) {
      setScore(s => s + 1);
      setMessage("🎉 Brilliant! You hit the target!");
      setWon(true);
    } else {
      setMessage(
        "Your answer is " +
        (Number.isInteger(answer) ? answer : answer.toFixed(2)) +
        ". Try another combination!"
      );
    }
  }

  function next() {
    setPuzzle(makePuzzle(level, fun));
    setPicked([]);
    setSigns([]);
    setMessage("");
    setWon(false);
    setRound(r => r + 1);
  }

  return (
    <div className="game-board adsumudi-game">

      <style>{`
        .adsumudi-game { overflow:hidden; }

        .adsumudi-toolbar {
          display:flex;
          flex-direction:column;
          gap:16px;
        }

        .adsumudi-toolbar .game-stats {
          margin-bottom:0;
        }

        .adsumudi-settings {
          display:flex;
          align-items:end;
          justify-content:center;
          flex-wrap:wrap;
          gap:12px;
        }

        .adsumudi-settings label {
          display:flex;
          flex-direction:column;
          gap:6px;
          color:#94a3b8;
          font-size:12px;
          font-weight:800;
        }

        .adsumudi-settings select,
        .adsumudi-mode {
          min-height:40px;
          border:1px solid #38bdf855;
          border-radius:9px;
          padding:8px 12px;
          background:#101a35;
          color:#fff;
          font:inherit;
        }

        .adsumudi-mode {
          cursor:pointer;
          font-weight:800;
        }

        .adsumudi-mode.active {
          background:#164e36;
          border-color:#4ade80;
          color:#bbf7d0;
        }

        .adsumudi-board-wrap {
          width:min(100%,470px);
          margin:14px auto 4px;
        }

        .adsumudi-hexagon {
          display:block;
          width:100%;
          height:auto;
          overflow:visible;
        }

        .adsumudi-title {
          fill:#fff;
          text-anchor:middle;
          font-family:Orbitron,sans-serif;
          font-size:12px;
          font-weight:900;
          letter-spacing:1px;
        }

        .adsumudi-level {
          fill:#cbd5e1;
          text-anchor:middle;
          font-size:9px;
          font-weight:800;
          letter-spacing:1px;
        }

        .adsumudi-number {
          fill:#09111f;
          text-anchor:middle;
          font-family:Orbitron,sans-serif;
          font-size:29px;
          font-weight:900;
        }

        .adsumudi-number.used {
          opacity:.3;
          text-decoration:line-through;
        }

        .adsumudi-target-label {
          fill:#94a3b8;
          text-anchor:middle;
          font-size:9px;
          font-weight:900;
          letter-spacing:1px;
        }

        .adsumudi-target {
          fill:#facc15;
          text-anchor:middle;
          font-family:Orbitron,sans-serif;
          font-size:24px;
          font-weight:900;
        }

        .adsumudi-instructions {
          display:flex;
          flex-direction:column;
          align-items:center;
          gap:5px;
          text-align:center;
          margin:12px 0;
        }

        .adsumudi-instructions strong {
          color:#f8fafc;
          font-family:Orbitron,sans-serif;
        }

        .adsumudi-instructions span {
          color:#94a3b8;
          font-size:12px;
        }

        .adsumudi-expression {
          min-height:52px;
          display:flex;
          align-items:center;
          justify-content:center;
          padding:12px;
          margin:14px 0;
          border:1px solid #38bdf855;
          border-radius:12px;
          background:#080d1c;
          color:#facc15;
          font-size:19px;
          font-weight:900;
          text-align:center;
          overflow-wrap:anywhere;
        }

        .adsumudi-pick-row {
          display:flex;
          justify-content:center;
          flex-wrap:wrap;
          gap:10px;
        }

        .adsumudi-pick {
          min-width:54px;
          min-height:54px;
          border:2px solid var(--tile-color);
          border-radius:12px;
          background:#172554;
          color:#fff;
          font-size:23px;
          font-weight:900;
          cursor:pointer;
        }

        .adsumudi-pick small {
          display:block;
          font-size:8px;
          letter-spacing:1px;
        }

        .adsumudi-pick.picked {
          opacity:.45;
        }

        .adsumudi-pick:disabled,
        .adsumudi-operations button:disabled,
        .adsumudi-game .game-actions button:disabled {
          cursor:not-allowed;
          opacity:.4;
        }

        .adsumudi-operations {
          display:flex;
          justify-content:center;
          gap:10px;
          margin-top:15px;
        }

        .adsumudi-operations .operator-button {
          min-width:54px;
          min-height:48px;
          font-size:23px;
        }

        @media(max-width:520px) {
          .adsumudi-game { padding:16px; }
          .adsumudi-settings { align-items:stretch; }
          .adsumudi-settings label,
          .adsumudi-settings select { width:100%; }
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
              onChange={e =>
                newSettings(Number(e.target.value), fun)
              }
            >
              <option value="1">Level 1 · up to 15</option>
              <option value="2">Level 2 · up to 25</option>
              <option value="3">Level 3 · up to 40</option>
            </select>
          </label>

          <button
            className={fun ? "adsumudi-mode active" : "adsumudi-mode"}
            onClick={() => newSettings(level, !fun)}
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
          aria-label="Rotated Adsumudi hexagon"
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
                <text
                  x={w.x}
                  y={w.y + 8}
                  className={
                    picked.includes(i)
                      ? "adsumudi-number used"
                      : "adsumudi-number"
                  }
                >
                  {puzzle.numbers[i]}
                </text>
              </g>
            ))}
          </g>

          <circle
            cx="160"
            cy="160"
            r="48"
            fill="#090d1c"
            stroke="#fff"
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
          Use each of the five numbers once, with four operations between them.
        </span>
      </div>

      <div className="adsumudi-expression" aria-live="polite">
        {shownExpression || "Your calculation will appear here"}
      </div>

      <div className="adsumudi-pick-row">
        {puzzle.numbers.map((n, i) => (
          <button
            key={i}
            className={
              picked.includes(i)
                ? "adsumudi-pick picked"
                : "adsumudi-pick"
            }
            style={{ "--tile-color": COLORS[i] }}
            disabled={!needNumber || won || picked.includes(i)}
            onClick={() => pickNumber(i)}
          >
            {n}
            {picked.includes(i) && <small>USED</small>}
          </button>
        ))}
      </div>

      <div className="adsumudi-operations">
        {(fun ? ["+", "−"] : ALL_OPS).map(op => (
          <button
            key={op}
            className="operator-button"
            disabled={needNumber || won || signs.length === 4}
            onClick={() => pickSign(op)}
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
            setPicked([]);
            setSigns([]);
            setMessage("");
          }}
        >
          Clear
        </button>

        <button
          className="primary-button"
          disabled={won}
          onClick={check}
        >
          Check Answer
        </button>
      </div>

      {message && (
        <p className="game-message" role="status">
          {message}
        </p>
      )}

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
          : "Use +, −, × and ÷. Multiplication and division are calculated first."}
      </p>
    </div>
  );
}
