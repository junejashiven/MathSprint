import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { evaluate } from "mathjs";
import "./style.css";

const GAMES = [
  ["AdSumudi", "adsumudi", "🃏", "Combine numbers to hit the target"],
  ["Number Blitz", "blitz", "⚡", "60 seconds of rapid-fire math"],
  ["Fraction Frenzy", "fraction", "🍕", "Choose the larger fraction"],
  ["Equation Builder", "equation", "🧮", "Build an expression for the target"],
  ["Math Tower", "tower", "🏰", "Climb by solving each floor"],
  ["Speed Round", "speed", "🏁", "Answer as fast as you can"]
];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = xs => xs[Math.floor(Math.random() * xs.length)];
const readStore = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const saveStore = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const cleanQuestion = q => q.replace(/\s*\([^()]*\)\s*$/, "").trim();

function App() {
  const [user, setUser] = useState(() => readStore("ms_user", null));
  const [assignments, setAssignments] = useState(() => readStore("ms_assignments", []));
  const [game, setGame] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [numQ, setNumQ] = useState(5);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [printMode, setPrintMode] = useState(false);

  useEffect(() => saveStore("ms_assignments", assignments), [assignments]);
  useEffect(() => { if (user) saveStore("ms_user", user); else localStorage.removeItem("ms_user"); }, [user]);

  function teacherLogin(name) {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    setUser({ role: "teacher", name: name.trim(), classCode: code });
    setNotice(`Your class code is ${code}. Share it with your students.`);
  }
  function studentLogin(name, code) {
    setUser({ role: "student", name: name.trim(), joinedClass: code.trim().toUpperCase() });
  }
  function logout() { setUser(null); setGame(null); setQuestions([]); setNotice(""); }

  async function generate() {
    if (!prompt.trim()) { setNotice("Please describe the questions you want first."); return; }
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/generate-questions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, num_questions: numQ })
      });
      if (!response.ok) throw new Error("Question service returned an error.");
      const data = await response.json();
      setQuestions(data.questions || []);
      setNotice(data.source === "gemini" ? "AI questions are ready!" : "Questions are ready! (Using the built-in demo question bank.)");
    } catch (err) {
      setNotice("Could not reach the question service. Please check your Vercel deployment and try again.");
    } finally { setBusy(false); }
  }
  function assign() {
    if (!questions.length) { setNotice("Generate questions before assigning them."); return; }
    const item = {
      id: crypto.randomUUID(), title: prompt.trim().slice(0, 40) || "Math assignment",
      questions, code: user.classCode, createdAt: new Date().toISOString()
    };
    setAssignments(prev => [item, ...prev]);
    setNotice("Assignment saved in this browser. Shared multi-device classrooms need a database connection.");
  }

  if (!user) return <Login onTeacher={teacherLogin} onStudent={studentLogin} notice={notice} />;
  const selected = GAMES.find(g => g[1] === game);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon">🚀</span><span>Math<span className="brand-accent">Sprint</span></span></div>
      <div className="profile"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div><strong>{user.name}</strong><small>{user.role === "teacher" ? "Teacher" : "Student"}</small></div></div>
      {user.role === "teacher" && <div className="class-code"><small>YOUR CLASS CODE</small><strong>{user.classCode}</strong><span>Share this with students</span></div>}
      {user.role === "student" && <div className="class-code"><small>JOINED CLASS</small><strong>{user.joinedClass}</strong></div>}
      <div className="nav-label">ARCADE</div>
      {GAMES.map(([name,key,emoji,desc]) => <button key={key} className={`nav-button ${game===key?"active":""}`} onClick={()=>setGame(key)}><span>{emoji}</span>{name}</button>)}
      <div className="sidebar-bottom">
        <button className="nav-button" onClick={()=>setGame(null)}>🏠 <span>Dashboard</span></button>
        <button className="nav-button logout" onClick={logout}>↪ <span>Log Out</span></button>
      </div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><span className="eyebrow">MATH ARCADE / CLASSROOM</span><h1>{selected ? selected[0] : "Dashboard"}</h1></div><div className="top-pill"><span className="online-dot"></span> Ready to play</div></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
      {game && <GameRouter game={game} />}
      {!game && user.role === "teacher" && <TeacherDashboard prompt={prompt} setPrompt={setPrompt} numQ={numQ} setNumQ={setNumQ} busy={busy} generate={generate} assign={assign} questions={questions} assignments={assignments} printMode={printMode} setPrintMode={setPrintMode} />}
      {!game && user.role === "student" && <StudentDashboard user={user} assignments={assignments} />}
      <footer>MathSprint <span>•</span> Arcade Math for Classrooms <span>•</span> Learning is a game</footer>
    </main>
  </div>;
}

function Login({ onTeacher, onStudent, notice }) {
  const [teacher, setTeacher] = useState("");
  const [student, setStudent] = useState("");
  const [code, setCode] = useState("");
  return <div className="login-page">
    <div className="login-glow glow-one"></div><div className="login-glow glow-two"></div>
    <div className="login-wrap">
      <div className="login-brand"><span>🚀</span><span>Math<span className="brand-accent">Sprint</span></span></div>
      <p className="eyebrow center">ARCADE MATH ADVENTURES</p>
      <h1>Make math your<br/><span className="gradient-text">superpower.</span></h1>
      <p className="login-sub">A classroom arcade where every problem is a new high score.</p>
      {notice && <div className="notice">{notice}</div>}
      <div className="login-cards">
        <form className="login-card" onSubmit={e=>{e.preventDefault(); if(teacher.trim()) onTeacher(teacher);}}>
          <div className="card-emoji">👩‍🏫</div><h2>Teacher Login</h2><p>Create a class and assign math challenges.</p>
          <label>Your name</label><input value={teacher} onChange={e=>setTeacher(e.target.value)} placeholder="Enter your name" required />
          <button className="primary-button" type="submit">Enter as Teacher <span>→</span></button>
        </form>
        <form className="login-card" onSubmit={e=>{e.preventDefault(); if(student.trim()&&code.trim()) onStudent(student,code);}}>
          <div className="card-emoji">🧑‍🎓</div><h2>Student Login</h2><p>Join your class and tackle your assignments.</p>
          <label>Your name</label><input value={student} onChange={e=>setStudent(e.target.value)} placeholder="Enter your name" required />
          <label>Class code</label><input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="E.g. A1B2C3" required />
          <button className="secondary-button" type="submit">Join Class <span>→</span></button>
        </form>
      </div>
      <small className="demo-note">Demo prototype: accounts and class data are stored in this browser.</small>
    </div>
  </div>;
}

function TeacherDashboard({prompt,setPrompt,numQ,setNumQ,busy,generate,assign,questions,assignments,printMode,setPrintMode}) {
  return <div className="dashboard-grid">
    <section className="panel ai-panel">
      <div className="panel-heading"><div><span className="eyebrow">TEACHER TOOLKIT</span><h2>✨ AI Question Generator</h2><p>Build a fresh set of classroom questions in seconds.</p></div><span className="panel-icon">✦</span></div>
      <label>What should students practise?</label>
      <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="e.g. 10 multiplication problems for Grade 3 using numbers up to 12" rows="3" />
      <div className="generator-controls"><div><label>Number of questions</label><select value={numQ} onChange={e=>setNumQ(Number(e.target.value))}>{[3,5,8,10,12,15].map(n=><option key={n} value={n}>{n} questions</option>)}</select></div><div className="button-row"><button className="primary-button" onClick={generate} disabled={busy}>{busy?"Generating…":"🎲 Generate Questions"}</button><button className="outline-button" onClick={assign}>📝 Assign to Class</button></div></div>
      {questions.length>0 && <div className="question-preview"><div className="section-title">Generated questions <span>{questions.length}</span></div>{questions.map((q,i)=><div className="question-line" key={i}><b>{i+1}.</b>{q}</div>)}<div className="button-row"><button className="outline-button" onClick={()=>setPrintMode(true)}>🖨️ Printable Worksheet</button></div></div>}
    </section>
    <section className="panel assignment-panel">
      <div className="panel-heading"><div><span className="eyebrow">CLASSROOM</span><h2>📚 Your Assignments</h2><p>Challenges you've prepared for your class.</p></div></div>
      {assignments.length===0 ? <div className="empty-state"><span>📭</span><strong>No assignments yet</strong><small>Generate questions, then assign them to your class.</small></div> : assignments.map(a=><div className="assignment-item" key={a.id}><div><strong>{a.title}</strong><small>{a.questions.length} questions · Code {a.code}</small></div><span className="tag">Assigned</span></div>)}
    </section>
    {printMode && questions.length>0 && <section className="panel worksheet"><div className="worksheet-head"><div><span className="eyebrow">PRINT READY</span><h2>MathSprint Worksheet</h2><p>{prompt}</p></div><button className="primary-button no-print" onClick={()=>window.print()}>🖨️ Print</button></div>{questions.map((q,i)=><div className="worksheet-question" key={i}><b>{i+1}.</b> {cleanQuestion(q)}<div className="answer-space"></div></div>)}<button className="outline-button no-print" onClick={()=>setPrintMode(false)}>Close worksheet</button></section>}
    <section className="stats-strip"><div><strong>6</strong><span>Arcade games</span></div><div><strong>{assignments.length}</strong><span>Assignments created</span></div><div><strong>∞</strong><span>Ways to learn</span></div></section>
  </div>;
}

function StudentDashboard({user,assignments}) {
  const mine = assignments.filter(a=>a.code===user.joinedClass);
  return <div className="student-welcome">
    <section className="hero-card"><div><span className="eyebrow">WELCOME BACK</span><h2>Hey, {user.name}! 👋</h2><p>Your next high score is just one problem away. Pick a game or check your assignments.</p></div><div className="hero-art">🏆</div></section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">CLASSROOM</span><h2>Your Assignments</h2></div></div>
      {mine.length===0 ? <div className="empty-state"><span>🎯</span><strong>No assignments found for this class code.</strong><small>Ask your teacher to share an assignment. This demo stores assignments in the same browser.</small></div> : mine.map(a=><StudentAssignment key={a.id} assignment={a}/>)}
    </section>
    <div className="game-grid">{GAMES.map(([n,k,e,d])=><div className="game-card" key={k}><span>{e}</span><strong>{n}</strong><small>{d}</small></div>)}</div>
  </div>;
}
function StudentAssignment({assignment}) {
  const [answers,setAnswers]=useState({});
  const [submitted,setSubmitted]=useState(false);
  return <div className="student-assignment"><h3>{assignment.title}</h3>{assignment.questions.map((q,i)=><div className="student-question" key={i}><label>{i+1}. {cleanQuestion(q)}</label><input disabled={submitted} value={answers[i]||""} onChange={e=>setAnswers({...answers,[i]:e.target.value})} placeholder="Your answer"/></div>)}{submitted?<span className="tag">Submitted (demo)</span>:<button className="primary-button" onClick={()=>setSubmitted(true)}>Submit Assignment</button>}</div>;
}

function GameRouter({game}) {
  switch(game) {
    case "adsumudi": return <AdSumudi/>;
    case "blitz": return <NumberBlitz/>;
    case "fraction": return <FractionFrenzy/>;
    case "equation": return <EquationBuilder/>;
    case "tower": return <MathTower/>;
    case "speed": return <SpeedRound/>;
    default: return null;
  }
}
function GamePanel({emoji,title,description,children}) {
  return <section className="panel game-panel"><div className="game-title"><span>{emoji}</span><div><h2>{title}</h2><p>{description}</p></div></div>{children}</section>;
}

function AdSumudi() {
  const [difficulty,setDifficulty]=useState(1), [fun,setFun]=useState(false);
  const [card,setCard]=useState(()=>newAdCard(1,false));
  const [selected,setSelected]=useState(null), [op,setOp]=useState(null), [message,setMessage]=useState("");
  function newCard(){setCard(newAdCard(difficulty,fun));setSelected(null);setOp(null);setMessage("");}
  function chooseOp(value){if(selected===null){setMessage("Choose your first number first.");return;}setOp(value);setMessage(`Now choose a second number for ${value}.`);}
  function chooseNumber(i){
    if(selected===null){setSelected(i);setMessage(`Selected ${card.outer[i]}. Now choose an operation.`);return;}
    if(op===null){setMessage("Choose an operation first.");return;}
    if(i===selected){setMessage("Pick a different second number.");return;}
    const a=card.outer[selected], b=card.outer[i]; let result;
    if(op==="+") result=a+b; else if(op==="-") result=a-b; else if(op==="×") result=a*b; else {
      if(b===0 || a%b!==0){setMessage("Division must be exact (no remainder).");return;} result=a/b;
    }
    const next={...card,outer:[...card.outer]};next.outer[i]=result;setCard(next);
    setMessage(result===card.target?`🎉 ADSUMUDI! You made ${card.target}!`:`${a} ${op} ${b} = ${result} · placed in slot ${i+1}`);
    setSelected(null);setOp(null);
  }
  return <GamePanel emoji="🃏" title="AdSumudi" description="Make the center number using the outer numbers.">
    <div className="game-controls"><label>Card difficulty<select value={difficulty} onChange={e=>{setDifficulty(+e.target.value);}}><option value="1">★ Easy</option><option value="2">★★ Medium</option><option value="3">★★★ Hard</option></select></label><label>Card type<select value={fun?"fun":"classic"} onChange={e=>setFun(e.target.value==="fun")}><option value="classic">Classic</option><option value="fun">Fun Ones (+ / − only)</option></select></label><button className="primary-button" onClick={newCard}>↻ New Card</button></div>
    <div className="ad-board"><div className="ad-target"><small>TARGET</small><strong>{card.target}</strong></div><div className="ad-numbers">{card.outer.map((n,i)=><button key={i} className={selected===i?"number-tile selected": "number-tile"} onClick={()=>chooseNumber(i)}>{n}</button>)}</div></div>
    <div className="operations"><span>OPERATIONS</span>{(fun?["+","-"]:["+","-","×","÷"]).map(x=><button className={op===x?"op-button chosen":"op-button"} key={x} onClick={()=>chooseOp(x)}>{x}</button>)}<button className="outline-button" onClick={()=>{setCard({...card,outer:[...card.original]});setSelected(null);setOp(null);setMessage("Card reset.");}}>Reset</button></div>
    {message&&<div className="game-message">{message}</div>}
    {card.outer.includes(card.target)&&<div className="success-message">🎉 You reached the target number!</div>}
  </GamePanel>;
}
function newAdCard(diff,fun){
  const cap=fun?15:[15,25,40][diff-1], max=fun||diff===1?9:diff===2?12:15;
  const outer=Array.from({length:5},()=>rand(1,max));
  let working=[...outer].sort(()=>Math.random()-.5), target=working[0];
  for(let i=1;i<rand(2,5);i++){const n=working[i],o=pick(fun?["+","-"]:["+","-","×","÷"]);if(o==="+")target+=n;else if(o==="-")target=Math.abs(target-n);else if(o==="×")target*=n;else target=target%n===0?target/n:target+n;if(target>cap)target=Math.max(1,Math.floor(target/2));}
  target=Math.max(1,Math.min(target,cap));
  return {outer,target,original:[...outer]};
}

function makeArithmetic(){
  let op=pick(["+","-","×"]),a=rand(1,12),b=rand(1,12);
  if(op==="-") [a,b]=[Math.max(a,b),Math.min(a,b)];
  return {a,b,op,answer:op==="+"?a+b:op==="-"?a-b:a*b};
}
function NumberBlitz(){
  const [running,setRunning]=useState(false),[score,setScore]=useState(0),[q,setQ]=useState(makeArithmetic),[answer,setAnswer]=useState(""),[end,setEnd]=useState(0),[now,setNow]=useState(Date.now());
  useEffect(()=>{if(!running)return;const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t);},[running]);
  const left=Math.max(0,Math.ceil((end-now)/1000));
  useEffect(()=>{if(running&&left<=0)setRunning(false);},[left,running]);
  function start(){setScore(0);setQ(makeArithmetic());setAnswer("");setEnd(Date.now()+60000);setNow(Date.now());setRunning(true);}
  function submit(e){e.preventDefault();if(Number(answer)===q.answer)setScore(s=>s+1);setQ(makeArithmetic());setAnswer("");}
  return <GamePanel emoji="⚡" title="Number Blitz" description="How many correct answers can you get in 60 seconds?">
    {!running?<div className="start-card"><div className="big-emoji">⚡</div><h3>Ready, set, calculate!</h3><p>You'll have 60 seconds. Every correct answer adds a point.</p><button className="primary-button" onClick={start}>START 60s BLITZ</button>{end>0&&<p className="final-score">Last score: {score}</p>}</div>:<><div className="score-row"><div><small>TIME LEFT</small><strong>{left}s</strong></div><div><small>SCORE</small><strong>{score}</strong></div></div><div className="math-question">{q.a} {q.op} {q.b} <span>= ?</span></div><form className="answer-form" onSubmit={submit}><input autoFocus type="number" value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Your answer" /><button className="primary-button">Submit ↗</button></form></>}
    {!running&&end>0&&left===0&&<div className="success-message">Time's up! Final score: {score}</div>}
  </GamePanel>;
}

function FractionFrenzy(){
  const [pair,setPair]=useState(newFractions),[score,setScore]=useState(0),[total,setTotal]=useState(0),[feedback,setFeedback]=useState("");
  function answer(side){const correct=side==="left"?pair.left.value>pair.right.value:pair.right.value>pair.left.value;setTotal(t=>t+1);if(correct)setScore(s=>s+1);setFeedback(correct?"Correct! 🎉":"Not quite — keep practising!");setPair(newFractions());}
  return <GamePanel emoji="🍕" title="Fraction Frenzy" description="Which fraction is larger? Compare the values and choose.">
    <div className="score-row"><div><small>SCORE</small><strong>{score} / {total}</strong></div><div><small>ACCURACY</small><strong>{total?Math.round(score/total*100):0}%</strong></div></div>
    <div className="fraction-duel"><button onClick={()=>answer("left")}><strong>{pair.left.n}/{pair.left.d}</strong><span>This is bigger</span></button><div className="versus">VS</div><button onClick={()=>answer("right")}><strong>{pair.right.n}/{pair.right.d}</strong><span>This is bigger</span></button></div>
    {feedback&&<div className="game-message">{feedback}</div>}
  </GamePanel>;
}
function newFractions(){const a=rand(1,9),b=rand(a+1,12),c=rand(1,9),d=rand(c+1,12);return {left:{n:a,d:b,value:a/b},right:{n:c,d:d,value:c/d}};}

function EquationBuilder(){
  const [puzzle,setPuzzle]=useState(newPuzzle),[expr,setExpr]=useState(""),[feedback,setFeedback]=useState("");
  function check(){try{if(!/^[0-9+\-*/().\s]+$/.test(expr))throw Error();const result=evaluate(expr);if(!Number.isFinite(result))throw Error();setFeedback(Math.abs(result-puzzle.target)<1e-9?"🎉 Perfect! You hit the target!":`You got ${result}. The target is ${puzzle.target}.`);}catch{setFeedback("Please enter a valid arithmetic expression using the available operators.");}}
  return <GamePanel emoji="🧮" title="Equation Builder" description="Use the numbers and operators to reach the target.">
    <div className="target-card"><small>TARGET</small><strong>{puzzle.target}</strong></div><div className="available-numbers">{puzzle.numbers.map((n,i)=><span key={i}>{n}</span>)}</div>
    <label className="field-label">Build your expression</label><input className="wide-input" value={expr} onChange={e=>setExpr(e.target.value)} placeholder="e.g. 3 + 5 * 2" onKeyDown={e=>e.key==="Enter"&&check()}/>
    <div className="button-row"><button className="primary-button" onClick={check}>Check Answer</button><button className="outline-button" onClick={()=>{setPuzzle(newPuzzle());setExpr("");setFeedback("");}}>New Puzzle</button></div>{feedback&&<div className="game-message">{feedback}</div>}
    <small className="muted">Use basic arithmetic: +, −, ×, ÷ and parentheses. Your available numbers are shown above.</small>
  </GamePanel>;
}
function newPuzzle(){return {target:rand(10,40),numbers:Array.from({length:4},()=>rand(1,9))};}

function MathTower(){
  const [level,setLevel]=useState(1),[q,setQ]=useState(()=>towerQuestion(1)),[answer,setAnswer]=useState(""),[feedback,setFeedback]=useState("");
  function climb(){if(Number(answer)===q.answer){setLevel(l=>l+1);setQ(towerQuestion(level+1));setFeedback("Correct! You climbed one floor. 🏆");}else{setLevel(l=>Math.max(1,l-1));setQ(towerQuestion(Math.max(1,level-1)));setFeedback("Not quite — the tower shook! You dropped one floor.");}setAnswer("");}
  return <GamePanel emoji="🏰" title="Math Tower" description="Climb the tower by solving problems. How high can you go?">
    <div className="tower-layout"><div className="tower-art">🏰<span>FLOOR {level}</span></div><div className="tower-challenge"><div className="score-row"><div><small>CURRENT FLOOR</small><strong>{level}</strong></div></div><div className="math-question">{q.a} {q.op} {q.b} <span>= ?</span></div><input className="wide-input" type="number" value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Your answer"/><button className="primary-button" onClick={climb}>Climb! ↑</button><button className="outline-button" onClick={()=>{setLevel(1);setQ(towerQuestion(1));setAnswer("");setFeedback("");}}>Restart from Floor 1</button></div></div>{feedback&&<div className="game-message">{feedback}</div>}
  </GamePanel>;
}
function towerQuestion(level){const max=5+level*2,a=rand(1,max),b=rand(1,max),op=level>=3?pick(["+","-","×"]):pick(["+","-"]);const x=op==="-"?Math.max(a,b):a,y=op==="-"?Math.min(a,b):b;return {a:x,b:y,op,answer:op==="+"?x+y:op==="-"?x-y:x*y};}

function SpeedRound(){
  const [running,setRunning]=useState(false),[score,setScore]=useState(0),[q,setQ]=useState(speedQuestion),[start,setStart]=useState(0),[now,setNow]=useState(Date.now()),[finalElapsed,setFinalElapsed]=useState(0);
  useEffect(()=>{if(!running)return;const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t);},[running]);
  const elapsed=running?Math.floor((now-start)/1000):finalElapsed;
  function begin(){setScore(0);setQ(speedQuestion());setStart(Date.now());setNow(Date.now());setFinalElapsed(0);setRunning(true);}
  function choose(n){if(n===q.answer)setScore(s=>s+1);setQ(speedQuestion());}
  return <GamePanel emoji="🏁" title="Speed Round" description="Answer as fast as you can — pure speed!">
    {!running?<div className="start-card"><div className="big-emoji">🏁</div><h3>How quick are you?</h3><p>Answer as many questions as you can. Stop whenever you're ready.</p><button className="primary-button" onClick={begin}>GO! 🚀</button></div>:<><div className="score-row"><div><small>TIME</small><strong>{elapsed}s</strong></div><div><small>SCORE</small><strong>{score}</strong></div></div><div className="math-question">{q.a} {q.op} {q.b}</div><div className="answer-options">{q.options.map((n,i)=><button key={i} onClick={()=>choose(n)}>{n}</button>)}</div><button className="outline-button" onClick={()=>{setFinalElapsed(Math.floor((Date.now()-start)/1000));setRunning(false);}}>Stop Round</button></>}
    {!running&&elapsed>0&&<div className="success-message">Final score: {score} in {elapsed} seconds.</div>}
  </GamePanel>;
}
function speedQuestion(){const a=rand(2,15),b=rand(2,12),op=pick(["+","×"]),answer=op==="+"?a+b:a*b,options=[answer];while(options.length<4){const n=answer+rand(-8,8);if(n>0&&!options.includes(n))options.push(n);}return {a,b,op,answer,options:options.sort(()=>Math.random()-.5)};}

createRoot(document.getElementById("root")).render(<App/>);
