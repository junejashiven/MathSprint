
import React, { useState } from "react";

const puzzles = [
  { numbers: [2, 3, 4], target: 14 },
  { numbers: [5, 2, 3], target: 11 },
  { numbers: [8, 3, 2], target: 14 },
  { numbers: [9, 4, 2], target: 17 },
  { numbers: [7, 5, 3], target: 26 },
];

export default function AdSumudi() {
  const [round, setRound] = useState(0);
  const [expression, setExpression] = useState("");
  const [message, setMessage] = useState("");
  const [score, setScore] = useState(0);

  const puzzle = puzzles[round % puzzles.length];

  function addNumber(number) {
    setExpression((current) => current + number);
    setMessage("");
  }

  function addOperator(operator) {
    setExpression((current) => {
      if (!current || /[+\-*/]$/.test(current)) return current;
      return current + operator;
    });
    setMessage("");
  }

  function clearExpression() {
    setExpression("");
    setMessage("");
  }

  function checkAnswer() {
    if (!expression || !/^[0-9+\-*/().\s]+$/.test(expression)) {
      setMessage("Build an expression first!");
      return;
    }

    try {
      const result = Function(
        `"use strict"; return (${expression})`
      )();

      if (!Number.isFinite(result)) {
        setMessage("That expression doesn't work. Try again!");
        return;
      }

      if (Math.abs(result - puzzle.target) < 0.000001) {
        setScore((current) => current + 1);
        setMessage("🎉 Correct! You hit the target!");
      } else {
        setMessage(`You got ${result}. Keep trying!`);
      }
    } catch {
      setMessage("That expression isn't valid yet.");
    }
  }

  function nextPuzzle() {
    setRound((current) => current + 1);
    setExpression("");
    setMessage("");
  }

  return (
    <div className="game-board">
      <div className="game-stats">
        <span>⭐ Score: {score}</span>
        <span>ROUND {round + 1}</span>
      </div>

      <div className="target-box">
        <span>TARGET NUMBER</span>
        <strong>{puzzle.target}</strong>
      </div>

      <h3>Use these numbers</h3>

      <div className="number-row">
        {puzzle.numbers.map((number, index) => (
          <button
            className="number-tile"
            key={`${round}-${index}`}
            onClick={() => addNumber(number)}
          >
            {number}
          </button>
        ))}
      </div>

      <h3>Build your expression</h3>

      <div className="expression-box">
        {expression || "Your expression appears here..."}
      </div>

      <div className="operator-row">
        {["+", "-", "*", "/", "(", ")"].map((operator) => (
          <button
            className="operator-button"
            key={operator}
            onClick={() => addOperator(operator)}
          >
            {operator}
          </button>
        ))}
      </div>

      <div className="game-actions">
        <button
          className="secondary-button"
          onClick={clearExpression}
        >
          Clear
        </button>

        <button
          className="primary-button"
          onClick={checkAnswer}
        >
          Check answer
        </button>
      </div>

      {message && (
        <p className="game-message">{message}</p>
      )}

      {message.includes("Correct") && (
        <button
          className="secondary-button next-button"
          onClick={nextPuzzle}
        >
          Next puzzle →
        </button>
      )}

      <p className="game-hint">
        Tip: Use +, −, × and ÷ to make the target.
      </p>
    </div>
  );
}
