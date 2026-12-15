import React, { useState, useEffect } from "react";
import AdSumudi from "./games/AdSumudi";
import NumberBlitz from "./games/NumberBlitz";
import FractionFrenzy from "./games/FractionFrenzy";
import EquationBuilder from "./games/EquationBuilder";
import MathTower from "./games/MathTower";
import SpeedRound from "./games/SpeedRound";
import { api } from "./lib/api";

const GAMES = [
  { id: "adsumudi", name: "AdSumudi", icon: "➕", color: "#38bdf8", desc: "Combine numbers to hit the target" },
  { id: "blitz", name: "Number Blitz", icon: "⚡", color: "#facc15", desc: "60-second speed challenge" },
  { id: "fraction", name: "Fraction Frenzy", icon: "🍕", color: "#fb7185", desc: "Master fractions fast" },
  { id: "equation", name: "Equation Builder", icon: "🧩", color: "#a78bfa", desc: "Build and solve equations" },
  { id: "tower", name: "Math Tower", icon: "🏰", color: "#4ade80", desc: "Climb by answering correctly" },
  { id: "speed", name: "Speed Round", icon: "🚀", color: "#fb923c", desc: "Race with pure speed" },
];

export default function App() {
  const [view, setView] = useState("home"); // home | teacher | student | game | shop
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [selectedGame, setSelectedGame] = useState(null);
  const [message, setMessage] = useState("");
  const [xp, setXp] = useState(0);
  const [coins, setCoins] = useState(0);
  const [level, setLevel] = useState(1);

  // Simple local persistence for demo (will move fully server-side next)
  useEffect(() => {
    const saved = localStorage.getItem("mathsprint_user");
    if (saved) {
      try {
        const u = JSON.parse(saved);
        setUser(u);
        setRole(u.role);
        setXp(u.xp || 0);
        setCoins(u.coins || 0);
        setLevel(Math.floor((u.xp || 0) / 100) + 1);
      } catch {}
    }
  }, []);

  function saveUser(u) {
    setUser(u);
    localStorage.setItem("mathsprint_user", JSON.stringify(u));
    setXp(u.xp || 0);
    setCoins(u.coins || 0);
    setLevel(Math.floor((u.xp || 0) / 100) + 1);
  }

  function loginAs(roleType) {
    const name = prompt(roleType === "teacher" ? "Teacher name:" : "Student name:");
    if (!name) return;
    const u = {
      id: Date.now().toString(36),
      name: name.trim(),
      role: roleType,
      xp: 0,
      coins: 50,
      inventory: [],
      classCode: roleType === "teacher" ? Math.random().toString(36).substring(2, 8).toUpperCase() : null,
      grade: roleType === "teacher" ? 5 : null,
    };
    saveUser(u);
    setRole(roleType);
    setView(roleType === "teacher" ? "teacher" : "student");
  }

  function logout() {
    localStorage.removeItem("mathsprint_user");
    setUser(null);
    setRole(null);
    setView("home");
    setSelectedGame(null);
  }

  function addRewards(earnedXp, earnedCoins) {
    if (!user) return;
    const updated = {
      ...user,
      xp: (user.xp || 0) + earnedXp,
      coins: (user.coins || 0) + earnedCoins,
    };
    saveUser(updated);
    setMessage(`+${earnedXp} XP  •  +${earnedCoins} coins`);
  }

  function openGame(gameId) {
    setSelectedGame(gameId);
    setView("game");
  }

  // ---------- RENDER ----------
  if (view === "game" && selectedGame) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <button className="btn ghost" onClick={() => { setView(role || "home"); setSelectedGame(null); }}>← Back</button>
          <div className="brand">MathSprint Arcade</div>
          <div className="stats">Lv {level} • {xp} XP • {coins} 🪙</div>
        </header>
        <main className="game-area">
          {selectedGame === "adsumudi" && <AdSumudi onComplete={(s) => addRewards(s * 5, s * 2)} />}
          {selectedGame === "blitz" && <NumberBlitz onComplete={(s) => addRewards(s * 3, s)} />}
          {selectedGame === "fraction" && <FractionFrenzy onComplete={(s) => addRewards(s * 4, s * 2)} />}
          {selectedGame === "equation" && <EquationBuilder onComplete={(s) => addRewards(20, 10)} />}
          {selectedGame === "tower" && <MathTower onComplete={(s) => addRewards(s * 5, s * 3)} />}
          {selectedGame === "speed" && <SpeedRound onComplete={(s) => addRewards(s * 2, s)} />}
        </main>
        {message && <div className="toast">{message}</div>}
      </div>
    );
  }

  if (view === "teacher" && user) {
    return <TeacherDashboard user={user} onLogout={logout} onPlay={() => setView("home")} onShop={() => setView("shop")} />;
  }

  if (view === "student" && user) {
    return <StudentDashboard user={user} onLogout={logout} onPlay={() => setView("home")} onShop={() => setView("shop")} xp={xp} coins={coins} level={level} />;
  }

  if (view === "shop" && user) {
    return <Shop user={user} coins={coins} onBack={() => setView(role || "home")} onBuy={(item, cost) => {
      if (coins >= cost) {
        const updated = { ...user, coins: coins - cost, inventory: [...(user.inventory || []), item] };
        saveUser(updated);
        setMessage(`Bought ${item}!`);
      } else setMessage("Not enough coins");
    }} />;
  }

  // HOME / ARCADE
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">⚡ MathSprint</div>
        <div className="stats">
          {user ? (
            <>
              <span>Lv {level}</span>
              <span>{xp} XP</span>
              <span>{coins} 🪙</span>
              <button className="btn ghost" onClick={() => setView("shop")}>Shop</button>
              <button className="btn ghost" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <button className="btn primary" onClick={() => loginAs("teacher")}>Teacher Login</button>
              <button className="btn secondary" onClick={() => loginAs("student")}>Student Login</button>
            </>
          )}
        </div>
      </header>

      <main className="home">
        <h1 className="title">MathSprint Arcade</h1>
        <p className="subtitle">Play. Learn. Level up.</p>

        {user && (
          <div className="role-bar">
            <button className="btn" onClick={() => setView(user.role)}>{user.role === "teacher" ? "Teacher Dashboard" : "My Assignments"}</button>
          </div>
        )}

        <div className="game-grid">
          {GAMES.map((g) => (
            <button key={g.id} className="game-card" style={{ "--accent": g.color }} onClick={() => openGame(g.id)}>
              <span className="game-icon">{g.icon}</span>
              <span className="game-name">{g.name}</span>
              <span className="game-desc">{g.desc}</span>
            </button>
          ))}
        </div>
      </main>

      {message && <div className="toast">{message}</div>}
    </div>
  );
}

// ---------- Teacher Dashboard ----------
function TeacherDashboard({ user, onLogout, onPlay, onShop }) {
  const [classes, setClasses] = useState(() => {
    const saved = localStorage.getItem("ms_classes_" + user.id);
    return saved ? JSON.parse(saved) : [{ id: "c1", name: user.name + "'s Class", grade: 5, code: user.classCode, students: [], assignments: [] }];
  });
  const [activeClass, setActiveClass] = useState(classes[0]);
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [questions, setQuestions] = useState([]);

  function saveClasses(next) {
    setClasses(next);
    localStorage.setItem("ms_classes_" + user.id, JSON.stringify(next));
  }

  async function generateQuestions() {
    if (!prompt.trim()) return;
    setGenerating(true);
    try {
      // Calls your existing API if available, otherwise demo questions
      const data = await api("generate", { method: "POST", body: JSON.stringify({ prompt, grade: activeClass.grade, count: 5 }) }).catch(() => null);
      const qs = data?.questions || [
        { q: "What is 7 × 8?", a: "56" },
        { q: "Calculate 15 + 23", a: "38" },
        { q: "What is 45 ÷ 5?", a: "9" },
        { q: "Solve 100 - 37", a: "63" },
        { q: "What is 6²?", a: "36" },
      ];
      setQuestions(qs);
    } finally {
      setGenerating(false);
    }
  }

  function assignToClass() {
    if (!questions.length) return;
    const updated = classes.map((c) => {
      if (c.id !== activeClass.id) return c;
      return {
        ...c,
        assignments: [
          ...c.assignments,
          { id: Date.now().toString(36), title: prompt.slice(0, 40) || "Assignment", questions, created: new Date().toISOString(), submissions: [] },
        ],
      };
    });
    saveClasses(updated);
    setActiveClass(updated.find((c) => c.id === activeClass.id));
    setQuestions([]);
    setPrompt("");
    alert("Assignment created and assigned to class!");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">Teacher Dashboard</div>
        <div className="stats">
          <button className="btn ghost" onClick={onPlay}>Arcade</button>
          <button className="btn ghost" onClick={onShop}>Shop</button>
          <button className="btn ghost" onClick={onLogout}>Log out</button>
        </div>
      </header>
      <main className="dashboard">
        <section className="panel">
          <h2>Your Class</h2>
          <p>Code: <strong>{activeClass.code}</strong> (share with students)</p>
          <p>Grade: {activeClass.grade}</p>
          <p>Students enrolled: {activeClass.students?.length || 0}</p>
          <p>Assignments: {activeClass.assignments?.length || 0}</p>
        </section>

        <section className="panel">
          <h2>Create Assignment (Gemini)</h2>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. 8 multiplication questions for grade 5, numbers up to 12" rows={3} />
          <div className="row">
            <button className="btn primary" onClick={generateQuestions} disabled={generating}>{generating ? "Generating…" : "Generate Questions"}</button>
            <button className="btn secondary" onClick={assignToClass} disabled={!questions.length}>Assign to Class</button>
          </div>
          {questions.length > 0 && (
            <ul className="q-list">
              {questions.map((q, i) => <li key={i}>{typeof q === "string" ? q : q.q}</li>)}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Assignments & Results</h2>
          {activeClass.assignments?.length ? activeClass.assignments.map((a) => (
            <div key={a.id} className="assignment-card">
              <strong>{a.title}</strong>
              <div>Questions: {a.questions.length} • Submissions: {a.submissions?.length || 0}</div>
              <div className="muted">Gemini will auto-mark student work. Teachers only view results.</div>
            </div>
          )) : <p className="muted">No assignments yet.</p>}
        </section>
      </main>
    </div>
  );
}

// ---------- Student Dashboard ----------
function StudentDashboard({ user, onLogout, onPlay, onShop, xp, coins, level }) {
  const [tab, setTab] = useState("active"); // active | finished
  // In a full version these come from the server by class code
  const [assignments] = useState([]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">Student Dashboard</div>
        <div className="stats">
          <span>Lv {level}</span>
          <span>{xp} XP</span>
          <span>{coins} 🪙</span>
          <button className="btn ghost" onClick={onPlay}>Arcade</button>
          <button className="btn ghost" onClick={onShop}>Shop</button>
          <button className="btn ghost" onClick={onLogout}>Log out</button>
        </div>
      </header>
      <main className="dashboard">
        <div className="tabs">
          <button className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>My Assignments</button>
          <button className={tab === "finished" ? "active" : ""} onClick={() => setTab("finished")}>Finished Assignments</button>
        </div>

        <section className="panel">
          {tab === "active" && (
            assignments.length === 0 ? (
              <p>No open assignments right now. Ask your teacher for the class code and play the Arcade to earn XP & coins!</p>
            ) : (
              assignments.map((a) => (
                <div key={a.id} className="assignment-card">
                  <strong>{a.title}</strong>
                  <button className="btn primary">Open</button>
                </div>
              ))
            )
          )}
          {tab === "finished" && <p className="muted">Finished assignments will appear here with marks and Gemini feedback.</p>}
        </section>
      </main>
    </div>
  );
}

// ---------- Shop ----------
function Shop({ user, coins, onBack, onBuy }) {
  const items = [
    { id: "hat1", name: "Neon Cap", cost: 30, type: "hat" },
    { id: "pet1", name: "Pixel Fox", cost: 80, type: "pet" },
    { id: "outfit1", name: "Arcade Jacket", cost: 120, type: "outfit" },
    { id: "acc1", name: "Lightning Badge", cost: 50, type: "accessory" },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="btn ghost" onClick={onBack}>← Back</button>
        <div className="brand">Character Shop</div>
        <div className="stats">{coins} 🪙</div>
      </header>
      <main className="dashboard">
        <div className="shop-grid">
          {items.map((item) => (
            <div key={item.id} className="shop-card">
              <div className="shop-name">{item.name}</div>
              <div className="shop-type">{item.type}</div>
              <div className="shop-cost">{item.cost} coins</div>
              <button className="btn primary" onClick={() => onBuy(item.name, item.cost)} disabled={coins < item.cost}>
                Buy
              </button>
            </div>
          ))}
        </div>
        <section className="panel">
          <h3>Your Inventory</h3>
          {(user.inventory || []).length ? user.inventory.join(", ") : "Nothing yet — earn coins in the Arcade!"}
        </section>
      </main>
    </div>
  );
}
