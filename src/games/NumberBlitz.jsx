
import React, { useEffect, useState } from "react";
import { getAdaptiveLevel, recordAdaptiveResult } from "../lib/adaptive";
import { sfxCorrect, sfxWrong } from "../lib/sound";
import { saveHighScore } from "../lib/highscores";

function makeQuestion(level = 1) {
  const operations = ["+", "-", "×"];
  const op = operations[Math.floor(Math.random() * operations.length)];
  const max = 8 + level * 6;
  let a = Math.floor(Math.random() * max) + 1;
  let b = Math.floor(Math.random() * max) + 1;

  if (op === "-" && b > a) {
    [a, b] = [b, a];
  }

  const answer =
    op === "+" ? a + b :
    op === "-" ? a - b :
    a * b;

  return { a, b, op, answer };
}

export default function NumberBlitz({ onReward } = {}) {
  const [level, setLevel] = useState(() => getAdaptiveLevel("blitz"));
  const [question, setQuestion] = useState(() => makeQuestion(getAdaptiveLevel("blitz")));
  const [answer, setAnswer] = useState("");
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(60);
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState("Press START to play!");
  const [answered, setAnswered] = useState(0);
  const [combo, setCombo] = useState(0);

  useEffect(() => {
    if (!playing) return;

    const timer = setInterval(() => {
      setTime(current => {
        if (current <= 1) {
          setPlaying(false);
      if (onReward) onReward(score, Math.max(1, Math.floor(score / 2)));
          saveHighScore("Number Blitz", score);
          setFeedback("Time is up! Great effort!");
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [playing]);

  function startGame() {
    setScore(0);
    setCombo(0);
    setTime(60);
    setAnswered(0);
    setAnswer("");
    setQuestion(makeQuestion());
    setFeedback("GO! Solve as many as you can!");
    setPlaying(true);
  }

  function submitAnswer(event) {
    event.preventDefault();

    if (!playing || answer.trim() === "") return;

    const correct = Number(answer) === question.answer;

    if (correct) {
      setScore(current => current + 1);
      setCombo(c => c + 1);
      setFeedback("⚡ CORRECT! +1 POINT!");
      sfxCorrect();
      const nextLevel = recordAdaptiveResult("blitz", true);
      setLevel(nextLevel);
      if (onReward) onReward(3, 1);
    } else {
      setCombo(0);
      setFeedback(`Incorrect! The answer was ${question.answer}.`);
      sfxWrong();
      const nextLevel = recordAdaptiveResult("blitz", false);
      setLevel(nextLevel);
    }

    setAnswered(current => current + 1);
    setAnswer("");
    setQuestion(makeQuestion());
  }

  return (
    <div className="number-blitz">
      <style>{`
        .number-blitz {
          max-width: 700px;
          margin: 30px auto;
          padding: 30px 20px;
          border-radius: 20px;
          background: linear-gradient(145deg, #171f42, #090e25);
          border: 1px solid #facc1555;
          color: white;
          text-align: center;
        }
        .number-blitz h2 {
          font-family: Orbitron, sans-serif;
          font-size: 32px;
          color: #facc15;
        }
        .blitz-stats {
          display: flex;
          justify-content: center;
          gap: 18px;
          flex-wrap: wrap;
          margin: 25px 0;
        }
        .blitz-stat {
          background: #080d20;
          border: 1px solid #ffffff22;
          border-radius: 12px;
          padding: 15px 25px;
          min-width: 120px;
        }
        .blitz-stat strong {
          display: block;
          font-size: 30px;
          color: #38bdf8;
        }
        .blitz-stat span {
          color: #94a3b8;
          font-size: 12px;
        }
        .blitz-question {
          font-size: clamp(35px, 8vw, 60px);
          font-weight: 900;
          margin: 35px 0;
        }
        .blitz-input {
          width: 180px;
          padding: 14px;
          border-radius: 10px;
          border: 2px solid #38bdf8;
          background: #080d20;
          color: white;
          font-size: 24px;
          text-align: center;
        }
        .blitz-button {
          padding: 13px 24px;
          margin: 8px;
          border: none;
          border-radius: 9px;
          background: #facc15;
          color: #111827;
          font-weight: 900;
          cursor: pointer;
        }
        .blitz-button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }
        .blitz-feedback {
          min-height: 30px;
          color: #a5f3fc;
          margin: 20px 0;
        }
      `}</style>

      <h2>⚡ NUMBER BLITZ</h2>
      <p>Answer as many questions as possible in 60 seconds!</p>

      <div className="blitz-stats">
        <div className="blitz-stat">
          <strong>{score}</strong>
          <span>SCORE</span>
        </div>

        <div className="blitz-stat">
          <strong>{time}</strong>
          <span>SECONDS LEFT</span>
        </div>

        <div className="blitz-stat">
          <strong>{answered}</strong>
          <span>ANSWERED</span>
        </div>

        <div className="blitz-stat">
          <strong>{combo}</strong>
          <span>COMBO</span>
        </div>
      </div>

      <div className="blitz-question">
        {question.a} {question.op} {question.b}
      </div>

      <form onSubmit={submitAnswer}>
        <input
          className="blitz-input"
          type="number"
          value={answer}
          onChange={event => setAnswer(event.target.value)}
          placeholder="Answer"
          disabled={!playing}
        />

        <div>
          <button
            className="blitz-button"
            type="submit"
            disabled={!playing || answer.trim() === ""}
          >
            SUBMIT →
          </button>
        </div>
      </form>

      <p className="blitz-feedback">{feedback}</p>

      {!playing && (
        <button className="blitz-button" onClick={startGame}>
          {time === 0 ? "PLAY AGAIN" : "START GAME"}
        </button>
      )}

      {time === 0 && (
        <h3>🏆 Final score: {score}</h3>
      )}
    </div>
  );
}
