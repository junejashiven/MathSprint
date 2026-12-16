
import React, { useState } from "react";
import { getAdaptiveLevel, recordAdaptiveResult } from "../lib/adaptive";
import { saveHighScore } from "../lib/highscores";

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function simplify(n, d) {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const divisor = gcd(Math.abs(n), Math.abs(d));
  return { n: n / divisor, d: d / divisor };
}

function fractionText(f) {
  return f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`;
}

function makeQuestion() {
  const operations = ["+", "-", "×", "÷"];
  const op = operations[Math.floor(Math.random() * operations.length)];

  const a = Math.floor(Math.random() * 8) + 1;
  const b = Math.floor(Math.random() * 8) + 1;
  const c = Math.floor(Math.random() * 8) + 1;
  const d = Math.floor(Math.random() * 8) + 1;

  let n, den;

  if (op === "+") {
    n = a * d + c * b;
    den = b * d;
  } else if (op === "-") {
    n = a * d - c * b;
    den = b * d;
  } else if (op === "×") {
    n = a * c;
    den = b * d;
  } else {
    n = a * d;
    den = b * c;
  }

  const correct = simplify(n, den);

  const distractors = [
    simplify(correct.n + 1, correct.d),
    simplify(correct.n - 1, correct.d),
    simplify(correct.n, correct.d + 1),
    simplify(correct.n + 2, correct.d)
  ];

  const unique = new Map();
  unique.set(`${correct.n}/${correct.d}`, correct);

  distractors.forEach(f => {
    unique.set(`${f.n}/${f.d}`, f);
  });

  const choices = Array.from(unique.values()).slice(0, 4);
  choices.sort(() => Math.random() - 0.5);

  return {
    first: `${a}/${b}`,
    second: `${c}/${d}`,
    operation: op,
    correct: fractionText(correct),
    choices: choices.map(fractionText)
  };
}

export default function FractionFrenzy({ onReward } = {}) {
  const [question, setQuestion] = useState(makeQuestion);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [feedback, setFeedback] = useState("Choose the correct answer!");

  function chooseAnswer(choice) {
    if (selected !== null) return;

    setSelected(choice);
    setAnswered(value => value + 1);

    if (choice === question.correct) {
      setScore(value => { const n = value + 1; if (onReward) onReward(4, 2); recordAdaptiveResult("fraction", true); saveHighScore("Fraction Frenzy", n); return n; });
      setStreak(value => value + 1);
      setFeedback("🎉 Correct! Excellent work!");
    } else {
      setStreak(0);
      setFeedback(`Not quite! The correct answer is ${question.correct}.`);
    }
  }

  function nextQuestion() {
    setQuestion(makeQuestion());
    setSelected(null);
    setFeedback("Choose the correct answer!");
  }

  function restartGame() {
    setQuestion(makeQuestion());
    setSelected(null);
    setScore(0);
    setStreak(0);
    setAnswered(0);
    setFeedback("Fresh start! Choose the correct answer!");
  }

  return (
    <div className="fraction-frenzy">
      <style>{`
        .fraction-frenzy {
          max-width: 750px;
          margin: 30px auto;
          padding: 30px 20px;
          border-radius: 20px;
          background: linear-gradient(145deg, #251448, #100b25);
          border: 1px solid #c084fc66;
          color: white;
          text-align: center;
        }
        .fraction-frenzy h2 {
          color: #c084fc;
          font-family: Orbitron, sans-serif;
          font-size: 32px;
        }
        .fraction-stats {
          display: flex;
          justify-content: center;
          gap: 14px;
          flex-wrap: wrap;
          margin: 25px 0;
        }
        .fraction-stat {
          background: #0d0920;
          border: 1px solid #ffffff22;
          border-radius: 12px;
          padding: 14px 22px;
          min-width: 110px;
        }
        .fraction-stat strong {
          display: block;
          font-size: 28px;
          color: #c084fc;
        }
        .fraction-stat span {
          color: #c4b5fd;
          font-size: 11px;
        }
        .fraction-question {
          font-size: clamp(28px, 7vw, 48px);
          font-weight: 900;
          margin: 40px 0;
        }
        .fraction-choices {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          max-width: 450px;
          margin: 25px auto;
        }
        .fraction-choice {
          padding: 18px;
          border-radius: 12px;
          border: 2px solid #a855f7;
          background: #241344;
          color: white;
          font-size: 23px;
          font-weight: 800;
          cursor: pointer;
        }
        .fraction-choice:hover:not(:disabled) {
          background: #6b21a8;
        }
        .fraction-choice:disabled {
          cursor: default;
          opacity: .8;
        }
        .fraction-choice.correct {
          background: #166534;
          border-color: #4ade80;
        }
        .fraction-choice.wrong {
          background: #991b1b;
          border-color: #f87171;
        }
        .fraction-action {
          background: #c084fc;
          color: #190b2d;
          padding: 13px 25px;
          border: none;
          border-radius: 9px;
          font-weight: 900;
          cursor: pointer;
          margin: 8px;
        }
        .fraction-feedback {
          min-height: 35px;
          color: #e9d5ff;
          margin: 22px 0;
        }
        @media (max-width: 450px) {
          .fraction-choices {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <h2>½ FRACTION FRENZY</h2>
      <p>Solve the fractions and build your winning streak!</p>

      <div className="fraction-stats">
        <div className="fraction-stat">
          <strong>{score}</strong>
          <span>SCORE</span>
        </div>
        <div className="fraction-stat">
          <strong>{streak}</strong>
          <span>STREAK</span>
        </div>
        <div className="fraction-stat">
          <strong>{answered}</strong>
          <span>ANSWERED</span>
        </div>
      </div>

      <div className="fraction-question">
        {question.first} {question.operation} {question.second} = ?
      </div>

      <p>Choose your answer:</p>

      <div className="fraction-choices">
        {question.choices.map((choice, index) => (
          <button
            key={`${choice}-${index}`}
            className={`fraction-choice ${
              selected !== null && choice === question.correct
                ? "correct"
                : selected === choice
                  ? "wrong"
                  : ""
            }`}
            disabled={selected !== null}
            onClick={() => chooseAnswer(choice)}
          >
            {choice}
          </button>
        ))}
      </div>

      <p className="fraction-feedback">{feedback}</p>

      {selected !== null && (
        <button className="fraction-action" onClick={nextQuestion}>
          NEXT QUESTION →
        </button>
      )}

      <button className="fraction-action" onClick={restartGame}>
        RESTART GAME
      </button>
    </div>
  );
}
