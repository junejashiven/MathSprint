import React, { useState } from "react";

function makeRound() {
  const a = 2 + Math.floor(Math.random() * 9);
  const b = 2 + Math.floor(Math.random() * 9);
  const c = 1 + Math.floor(Math.random() * 12);
  const values = [a, b, c].sort(() => Math.random() - 0.5);
  const target = values[0] + values[1] + values[2];
  return { values, target };
}

export default function EquationBuilder({ onReward } = {}) {
  const [round, setRound] = useState(makeRound);
  const [slots, setSlots] = useState([null, null, null]);
  const [ops, setOps] = useState(["+", "+"]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("Arrange the numbers and operators to make the target.");
  const [used, setUsed] = useState([]);
  const value = slots.every(v => v !== null) ? slots[0] + (ops[0] === "+" ? 1 : -1) * slots[1] + (ops[1] === "+" ? 1 : -1) * slots[2] : null;

  function chooseNumber(index) {
    if (used.includes(index)) return;
    const slot = slots.findIndex(v => v === null);
    if (slot < 0) return;
    setSlots(old => old.map((v, i) => i === slot ? round.values[index] : v));
    setUsed(old => [...old, index]);
    setMessage("Keep going — fill all three number spaces.");
  }
  function check() {
    if (slots.some(v => v === null)) return setMessage("Fill all three number spaces first.");
    if (value === round.target) {
      setScore(s => { const n = s + 1; if (onReward) onReward(6, 3); return n; });
      setMessage("🎉 Correct equation! +1 point.");
    } else setMessage(`Not quite. Your equation equals ${value}. Try another arrangement.`);
  }
  function next() { setRound(makeRound()); setSlots([null,null,null]); setUsed([]); setOps(["+","+"]); setMessage("New target! Build an equation."); }
  function reset() { setSlots([null,null,null]); setUsed([]); setMessage("Cleared. Try again!"); }

  return <section className="game-board extra-game"><h2>🧩 Equation Builder</h2><p>Use each number once. Choose + or − between numbers to reach the target.</p><div className="game-stats"><span>⭐ Score: {score}</span><span>🎯 Target: {round.target}</span></div><div className="equation-slots">{slots.map((n,i)=><React.Fragment key={i}>{i>0 && <button className="operator-button" onClick={()=>setOps(old=>old.map((v,j)=>j===i-1?(v==="+"?"−":"+"):v))}>{ops[i-1]}</button>}<div className="equation-slot">{n ?? "?"}</div></React.Fragment>)}</div><p>Pick your numbers</p><div className="choice-row">{round.values.map((n,i)=><button className="choice-button" key={i} disabled={used.includes(i)} onClick={()=>chooseNumber(i)}>{n}</button>)}</div><div className="game-actions"><button onClick={check}>Check equation</button><button onClick={reset}>Clear</button><button onClick={next}>Next challenge →</button></div><p className="game-message">{message}</p></section>;
}
