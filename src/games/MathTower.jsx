import React, { useState } from "react";

function questionFor(level) {
  const a = 2 + Math.floor(Math.random() * (5 + level * 2));
  const b = 2 + Math.floor(Math.random() * (5 + level * 2));
  const op = level < 3 ? ["+", "−"][Math.floor(Math.random()*2)] : ["+", "−", "×"][Math.floor(Math.random()*3)];
  const x = op === "−" && b > a ? b : a;
  const y = op === "−" && b > a ? a : b;
  return { text: `${x} ${op} ${y}`, answer: op === "+" ? x+y : op === "−" ? x-y : x*y };
}
function choices(answer) { const set = new Set([answer]); while(set.size<4) set.add(Math.max(0,answer+Math.floor(Math.random()*13)-6)); return [...set].sort(()=>Math.random()-0.5); }
export default function MathTower({ onReward } = {}) {
  const [level,setLevel]=useState(1); const [q,setQ]=useState(()=>questionFor(1)); const [opts,setOpts]=useState(()=>choices(q.answer)); const [lives,setLives]=useState(3); const [message,setMessage]=useState("Answer correctly to climb!"); const [done,setDone]=useState(false);
  function answer(n){ if(done)return; if(n===q.answer){ if(level===10){setDone(true);setMessage("🏆 You reached the top of Math Tower!"); if (onReward) onReward(30, 15);return;} const next=level+1; const nq=questionFor(next); setLevel(next);setQ(nq);setOpts(choices(nq.answer));setMessage("Correct! You climbed one floor."); if (onReward) onReward(5, 2); } else { const left=lives-1;setLives(left);setMessage(`Not quite — the answer was ${q.answer}.`); if(left===0)setDone(true); }}
  function restart(){setLevel(1);setLives(3);setDone(false);const nq=questionFor(1);setQ(nq);setOpts(choices(nq.answer));setMessage("New climb! Good luck.");}
  return <section className="game-board extra-game"><h2>🏰 Math Tower</h2><p>Climb all 10 floors by solving each math challenge. You have three lives.</p><div className="tower-wrap"><div className="tower"><div className="tower-top">🏁</div>{Array.from({length:10},(_,i)=><div key={i} className={`tower-floor ${i<level?"reached":""}`}><span>Floor {10-i}</span>{i===10-level&&<b>🧗</b>}</div>)}</div><div className="tower-stats"><strong>Floor {level}/10</strong><strong>❤️ {lives} lives</strong></div></div><div className="question-card"><small>YOUR CHALLENGE</small><h3>{done?"Climb complete":q.text+" = ?"}</h3><div className="choice-row">{opts.map((n,i)=><button className="choice-button" key={i} disabled={done} onClick={()=>answer(n)}>{n}</button>)}</div></div><p className="game-message">{message}</p>{done&&<button onClick={restart}>Play again</button>}</section>;
}
