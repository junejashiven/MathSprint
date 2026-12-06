import React, { useState } from "react";

const MODES = ["Easy", "Medium", "Hard", "Monstrous"];
const STARS = [1, 2, 3];

const COLORS = [
  "#111111",
  "#e85d75",
  "#f5b942",
  "#32b67a",
  "#9b72cf",
  "#32a9d6"
];

const OPERATIONS = ["+", "-", "×", "÷"];

function calculate(a, b, op) {
  if (op === "+") return a + b;
  if (op === "-") return Math.abs(a - b);
  if (op === "×") return a * b;
  if (op === "÷") return b !== 0 && a % b === 0 ? a / b : null;
  return null;
}

function makeCard(funMode, stars, mode) {
  const required = MODES.indexOf(mode) + 2;
  const maxTarget = funMode ? 12 : [15, 25, 40][stars - 1];

  for (let attempt = 0; attempt < 2000; attempt++) {
    const numbers = Array.from(
      { length: 5 },
      () => Math.floor(Math.random() * 9) + 1
    );

    let result = numbers[0];
    const steps = [];
    let valid = true;

    for (let i = 1; i < required; i++) {
      const operations = funMode ? ["+", "-"] : OPERATIONS;
      const op = operations[Math.floor(Math.random() * operations.length)];
      const next = calculate(result, numbers[i], op);

      if (next === null || next <= 0 || next > 100) {
        valid = false;
        break;
      }

      steps.push({ op, first: i === 1 ? 0 : i - 1, second: i });
      result = next;
    }

    if (valid && result <= maxTarget) {
      return {
        numbers,
        target: result,
        required,
        steps
      };
    }
  }

  return {
    numbers: [1, 2, 3, 4, 5],
    target: 3,
    required: 2,
    steps: [{ op: "+", first: 0, second: 1 }]
  };
}

export default function AdSumudi() {
  const [funMode, setFunMode] = useState(false);
  const [stars, setStars] = useState(1);
  const [mode, setMode] = useState("Easy");

  const [card, setCard] = useState(() =>
    makeCard(false, 1, "Easy")
  );

  const [numbers, setNumbers] = useState(
    () => card.numbers.map(value => ({ value, used: 1 }))
  );

  const [first, setFirst] = useState(null);
  const [operation, setOperation] = useState(null);
  const [message, setMessage] = useState("Choose your first number!");
  const [hint, setHint] = useState(false);
  const [won, setWon] = useState(false);

  function newCard() {
    const next = makeCard(funMode, stars, mode);
    setCard(next);
    setNumbers(next.numbers.map(value => ({ value, used: 1 })));
    setFirst(null);
    setOperation(null);
    setMessage("New card! Choose your first number.");
    setHint(false);
    setWon(false);
  }

  function changeMode(newMode) {
    setMode(newMode);
    const next = makeCard(funMode, stars, newMode);
    setCard(next);
    setNumbers(next.numbers.map(value => ({ value, used: 1 })));
    setFirst(null);
    setOperation(null);
    setMessage("New difficulty! Choose your first number.");
    setWon(false);
    setHint(false);
  }

  function changeStars(newStars) {
    setStars(newStars);
    const next = makeCard(funMode, newStars, mode);
    setCard(next);
    setNumbers(next.numbers.map(value => ({ value, used: 1 })));
    setFirst(null);
    setOperation(null);
    setMessage("New card difficulty!");
    setWon(false);
    setHint(false);
  }

  function toggleFunMode() {
    const nextMode = !funMode;
    setFunMode(nextMode);

    const next = makeCard(nextMode, stars, mode);
    setCard(next);
    setNumbers(next.numbers.map(value => ({ value, used: 1 })));
    setFirst(null);
    setOperation(null);
    setMessage(nextMode ? "Fun Mode is on!" : "Classic Mode is on!");
    setWon(false);
    setHint(false);
  }

  function chooseNumber(index) {
    if (won || numbers[index] === null) return;

    if (first === null) {
      setFirst(index);
      setMessage("Now choose an operation!");
      return;
    }

    if (operation === null) {
      if (first === index) {
        setFirst(null);
        setMessage("Choose your first number!");
      } else {
        setMessage("Choose an operation first!");
      }
      return;
    }

    if (first === index) {
      setMessage("Choose a different second number!");
      return;
    }

    const a = numbers[first].value;
    const b = numbers[index].value;
    const result = calculate(a, b, operation);

    if (result === null) {
      setMessage("That division does not give a whole number. Try again!");
      setOperation(null);
      return;
    }

    const updated = [...numbers];
    const totalUsed = numbers[first].used + numbers[index].used;

    updated[first] = null;
    updated[index] = {
      value: result,
      used: totalUsed
    };

    setNumbers(updated);
    setFirst(null);
    setOperation(null);

    if (result === card.target && totalUsed >= card.required) {
      setWon(true);
      setMessage("🎉 AMAZING! YOU REACHED THE TARGET!");
    } else if (result === card.target) {
      setMessage("You reached the target! But combine more numbers for this level.");
    } else {
      setMessage(`${a} ${operation} ${b} = ${result}. Keep going!`);
    }
  }

  function chooseOperation(op) {
    if (won) return;

    if (first === null) {
      setMessage("Choose your first number first!");
      return;
    }

    setOperation(op);
    setMessage("Great! Now choose your second number.");
  }

  function showHint() {
    const step = card.steps.find(s =>
      numbers[s.first] !== null && numbers[s.second] !== null
    );

    if (!step) {
      setMessage("Try combining the remaining numbers!");
      return;
    }

    setHint(true);
    setMessage(
      `Hint: Try ${numbers[step.first].value} ${step.op} ${numbers[step.second].value}`
    );
  }

  const positions = [
    [160, 35],
    [265, 95],
    [265, 225],
    [160, 285],
    [55, 225],
    [55, 95]
  ];

  return (
    <div className="adsumudi">
      <style>{`
        .adsumudi {
          max-width: 850px;
          margin: 30px auto;
          padding: 25px;
          color: white;
          background: #1263b5;
          border-radius: 20px;
          text-align: center;
        }
        .adsumudi h1 {
          font-family: Orbitron, sans-serif;
          font-size: 34px;
        }
        .ad-controls {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 10px;
          margin: 15px 0;
        }
        .ad-controls button, .ad-action {
          border: 1px solid #ffffff66;
          background: #092c58;
          color: white;
          padding: 10px 15px;
          border-radius: 9px;
          cursor: pointer;
        }
        .ad-controls button.active {
          background: #facc15;
          color: #111827;
          font-weight: bold;
        }
        .ad-hex {
          width: 100%;
          max-width: 440px;
          margin: auto;
        }
        .ad-hex text {
          font-family: Orbitron, sans-serif;
          font-weight: bold;
          text-anchor: middle;
          dominant-baseline: middle;
          pointer-events: none;
        }
        .ad-number {
          cursor: pointer;
          stroke: white;
          stroke-width: 3;
        }
        .ad-number.selected {
          stroke: #facc15;
          stroke-width: 7;
        }
        .ad-action {
          margin: 8px;
          font-size: 15px;
        }
        .ad-message {
          background: #092c58;
          border-radius: 10px;
          padding: 13px;
          min-height: 45px;
        }
      `}</style>

      <h1>⬡ AdSumudi</h1>

      <div className="ad-controls">
        <button onClick={newCard}>＋ New Card</button>
        <button
          className={funMode ? "active" : ""}
          onClick={toggleFunMode}
        >
          Fun Mode: {funMode ? "ON" : "OFF"}
        </button>
      </div>

      <p>{funMode ? "FUN MODE" : "CLASSIC MODE"} · {mode}</p>

      <div className="ad-controls">
        {MODES.map(m => (
          <button
            key={m}
            className={mode === m ? "active" : ""}
            onClick={() => changeMode(m)}
          >
            {m}
          </button>
        ))}
      </div>

      <p>Card Difficulty</p>

      <div className="ad-controls">
        {STARS.map(s => (
          <button
            key={s}
            className={stars === s ? "active" : ""}
            onClick={() => changeStars(s)}
          >
            {"★".repeat(s)}
          </button>
        ))}
      </div>

      <svg className="ad-hex" viewBox="0 0 320 320">
        <polygon
          points="160,20 280,90 280,230 160,300 40,230 40,90"
          fill="none"
          stroke="white"
          strokeWidth="5"
        />

        {positions.map(([x, y], i) => {
          const numberIndex = i - 1;
          const isTop = i === 0;
          const item = isTop ? null : numbers[numberIndex];

          return (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r="43"
                fill={COLORS[i]}
                className={
                  !isTop && first === numberIndex
                    ? "ad-number selected"
                    : "ad-number"
                }
                onClick={() => !isTop && chooseNumber(numberIndex)}
                style={{
                  cursor: isTop || !item ? "default" : "pointer"
                }}
              />

              {isTop ? (
                <>
                  <text x={x} y={y - 7} fill="white" fontSize="10">
                    ADSUMUDI
                  </text>
                  <text x={x} y={y + 10} fill="white" fontSize="9">
                    {mode.toUpperCase()}
                  </text>
                </>
              ) : (
                <text
                  x={x}
                  y={y}
                  fill="white"
                  fontSize="24"
                >
                  {item ? item.value : ""}
                </text>
              )}
            </g>
          );
        })}

        <circle cx="160" cy="160" r="40" fill="white" />
        <text x="160" y="160" fill="#111827" fontSize="27">
          {card.target}
        </text>
      </svg>

      <p className="ad-message">{message}</p>

      <p>
        {first === null
          ? "1. Choose a number"
          : operation === null
            ? "2. Choose an operation"
            : "3. Choose your second number"}
      </p>

      <div className="ad-controls">
        {(funMode ? ["+", "-"] : OPERATIONS).map(op => (
          <button
            key={op}
            className={operation === op ? "active" : ""}
            onClick={() => chooseOperation(op)}
          >
            {op}
          </button>
        ))}
      </div>

      <button className="ad-action" onClick={showHint}>
        💡 Hint
      </button>

      {hint && (
        <p>
          Follow the hint above to help reach the target.
        </p>
      )}

      {won && (
        <h2>🏆 YOU WIN! 🏆</h2>
      )}
    </div>
  );
}