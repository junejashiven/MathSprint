
import React, { useEffect, useState } from "react";
import { recordAssignmentComplete } from "./lib/progress";

const api = async (path, options = {}) => {
  const response = await fetch("/api/" + path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
};

export default function Classroom({ initialRole = "student" }) {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState(initialRole);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [classCode, setClassCode] = useState("");

  const [className, setClassName] = useState("");
  const [classGrade, setClassGrade] = useState(5);
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [studentTab, setStudentTab] = useState("active"); // active | finished
  const [activeAssignmentId, setActiveAssignmentId] = useState(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [reviewResult, setReviewResult] = useState(null); // after submit
  const [finishedIds, setFinishedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem("ms_finished") || "[]"); } catch { return []; }
  });
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const [rosterStudents, setRosterStudents] = useState([]);
  const [rosterClass, setRosterClass] = useState(null);
  const [pickedStudent, setPickedStudent] = useState(null);
  const [newStudentName, setNewStudentName] = useState("");

  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [count, setCount] = useState(10);
  const [answers, setAnswers] = useState({});

  const [arcadeEnabled, setArcadeEnabled] = useState(false);
  const [arcadePassword, setArcadePassword] = useState("");

  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const me = await api("me");
    setUser(me.user);

    if (me.user) {
      const c = await api("classes");
      const a = await api("assignments");

      setClasses(c.classes || []);
      setAssignments(a.assignments || []);

      if (me.user.role === "teacher") {
        const settings = await api("arcade-settings");
        setArcadeEnabled(Boolean(settings.enabled));
      } else {
        setArcadeEnabled(false);
      }
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ms_answers");
      if (saved) setAnswers(JSON.parse(saved));
    } catch {}
    refresh().catch((e) => setMessage(e.message));
  }, []);

  async function run(action) {
    setBusy(true);
    setMessage("");

    try {
      await action();
      await refresh();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitAuth(e) {
    e.preventDefault();

    await run(async () => {
      const result = await api(
        mode === "register" ? "register" : "login",
        {
          method: "POST",
          body: JSON.stringify({
            name,
            email,
            password,
            role,
            classCode,
          }),
        }
      );

      setUser(result.user);
      setMessage("Welcome to MathSprint!");
    });
  }

  async function deleteClass(cls) {
    if (!confirm("Delete classroom " + (cls.name || "") + "?")) return;
    await run(async () => {
      await api("delete-class", {
        method: "POST",
        body: JSON.stringify({ classId: cls.id }),
      });
      setMessage("Classroom deleted.");
    });
  }

  async function addStudentSlot(cls) {
    if (!newStudentName.trim()) {
      setMessage("Enter a student name.");
      return;
    }
    await run(async () => {
      await api("student-slot", {
        method: "POST",
        body: JSON.stringify({ classId: cls.id, name: newStudentName.trim() }),
      });
      setNewStudentName("");
      setMessage("Student profile added. They can join with the class code and pick their name.");
    });
  }

  async function loadRoster() {
    await run(async () => {
      const data = await api("roster", {
        method: "POST",
        body: JSON.stringify({ classCode }),
      });
      setRosterClass(data.class);
      setRosterStudents(data.students || []);
      setMode("roster");
      setMessage("");
    });
  }

  async function googleSignIn() {
    setBusy(true);
    setMessage("");
    try {
      const cfg = await api("google-config");
      if (!cfg.enabled || !cfg.clientId) {
        setMessage("GOOGLE_CLIENT_ID is missing on the server. Add it in Vercel → Settings → Environment Variables, then redeploy.");
        return;
      }

      // Wait for GIS script
      let tries = 0;
      while ((!window.google || !window.google.accounts) && tries < 40) {
        await new Promise((r) => setTimeout(r, 100));
        tries += 1;
      }
      if (!window.google || !window.google.accounts) {
        setMessage("Google script failed to load. Check your network / ad blockers.");
        return;
      }

      await new Promise((resolve, reject) => {
        try {
          window.google.accounts.id.initialize({
            client_id: cfg.clientId,
            callback: async (response) => {
              try {
                if (!response.credential) {
                  reject(new Error("No credential from Google."));
                  return;
                }
                const result = await api("google", {
                  method: "POST",
                  body: JSON.stringify({ credential: response.credential }),
                });
                setUser(result.user);
                setRole("teacher");
                setMessage("Signed in with Google as " + (result.user.name || result.user.email));
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            auto_select: false,
          });
          // One-tap / prompt
          window.google.accounts.id.prompt((notification) => {
            if (notification && notification.isNotDisplayed && notification.isNotDisplayed()) {
              // Fallback: render a temporary google button
              const host = document.getElementById("google-btn-host");
              if (host) {
                host.innerHTML = "";
                window.google.accounts.id.renderButton(host, {
                  theme: "outline",
                  size: "large",
                  text: "signin_with",
                  shape: "rectangular",
                  width: 280,
                });
                setMessage("Use the Google button below to continue.");
              } else {
                reject(new Error("Google prompt was blocked. Allow cookies/popups for this site."));
              }
            }
          });
        } catch (e) {
          reject(e);
        }
      });
    } catch (e) {
      setMessage(e.message || "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function studentLoginSubmit(e) {
    e.preventDefault();
    if (!pickedStudent) return;
    await run(async () => {
      const result = await api("student-login", {
        method: "POST",
        body: JSON.stringify({
          studentId: pickedStudent.id,
          password,
        }),
      });
      setUser(result.user);
      setMode("login");
      setMessage("Welcome, " + result.user.name + "!");
    });
  }

  async function createClass() {
    await run(async () => {
      const result = await api("classes", {
        method: "POST",
        body: JSON.stringify({ name: className, grade: classGrade }),
      });

      setMessage("Class created (Grade " + classGrade + "). Code: " + result.class.code);
      setClassName("");
    });
  }

  async function createAssignment(cls) {
    await run(async () => {
      const result = await api("assignments", {
        method: "POST",
        body: JSON.stringify({
          classId: cls.id,
          title,
          prompt,
          count,
          grade: cls.grade || classGrade || 5,
          generateWithAI: true,
        }),
      });

      setMessage("Assignment created: " + result.assignment.title);
      setTitle("");
      setPrompt("");
    });
  }

  async function submitWork(assignment) {
    await run(async () => {
      const result = await api("submit", {
        method: "POST",
        body: JSON.stringify({
          assignmentId: assignment.id,
          answers: assignment.questions.map(
            (q, i) => answers[assignment.id + "-" + i] || ""
          ),
          idempotencyKey: crypto.randomUUID(),
        }),
      });

      const sub = result.submission || {};
      setReviewResult({
        assignment,
        submission: sub,
        answers: assignment.questions.map((q, i) => answers[assignment.id + "-" + i] || ""),
      });
      try { recordAssignmentComplete(); } catch {}
      setMessage(
        sub.status === "completed"
          ? "Work submitted and marked by Gemini!"
          : "Work saved. Marking is pending."
      );
    });
  }

  function markFinished(assignmentId) {
    const next = Array.from(new Set([...finishedIds, assignmentId]));
    setFinishedIds(next);
    localStorage.setItem("ms_finished", JSON.stringify(next));
    setActiveAssignmentId(null);
    setCurrentQ(0);
    setReviewResult(null);
    setStudentTab("finished");
  }

  function saveAnswerLocal(assignmentId, index, value) {
    setAnswers((old) => {
      const next = { ...old, [assignmentId + "-" + index]: value };
      try { localStorage.setItem("ms_answers", JSON.stringify(next)); } catch {}
      return next;
    });
  }

  async function saveArcadePassword(e) {
    e.preventDefault();

    await run(async () => {
      await api("arcade-settings", {
        method: "POST",
        body: JSON.stringify({
          enabled: true,
          password: arcadePassword,
        }),
      });

      setArcadeEnabled(true);
      setArcadePassword("");
      setMessage("Arcade password saved successfully!");
    });
  }

  async function disableArcadePassword() {
    await run(async () => {
      await api("arcade-settings", {
        method: "POST",
        body: JSON.stringify({ enabled: false }),
      });

      setArcadeEnabled(false);
      setArcadePassword("");
      setMessage("Arcade password protection has been disabled.");
    });
  }

  async function signOut() {
    await run(async () => {
      await api("logout", {
        method: "POST",
        body: "{}",
      });

      setUser(null);
      setClasses([]);
      setAssignments([]);
      setArcadeEnabled(false);
    });
  }

  if (!user) {
    return (
      <section className="classroom">
        <h1>🧮 MathSprint Classroom</h1>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <button className={role === "teacher" ? "primary-button" : "secondary-button"} onClick={() => { setRole("teacher"); setMode("login"); setRosterStudents([]); setPickedStudent(null); }}>Teacher</button>
          <button className={role === "student" ? "primary-button" : "secondary-button"} onClick={() => { setRole("student"); setMode("student-code"); setRosterStudents([]); setPickedStudent(null); }}>Student</button>
        </div>

        {role === "teacher" && (
          <>
            <h2>{mode === "register" ? "Teacher register" : "Teacher sign in"}</h2>
            <form onSubmit={submitAuth}>
              {mode === "register" && (
                <input className="answer-input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
              )}
              <p>
                <input className="answer-input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </p>
              <p>
                <input className="answer-input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </p>
              <button className="primary-button" type="submit" disabled={busy}>{busy ? "Please wait…" : (mode === "register" ? "Create teacher account" : "Sign in")}</button>
            </form>
            <p>
              <button className="secondary-button" onClick={() => setMode(mode === "register" ? "login" : "register")}>
                {mode === "register" ? "Have an account? Sign in" : "New teacher? Register"}
              </button>
            </p>
            <p style={{ marginTop: 12 }}>
              <button
                className="secondary-button"
                type="button"
                disabled={busy}
                onClick={googleSignIn}
              >
                🔐 Sign in with Google
              </button>
            </p>
            <div id="google-btn-host" style={{ marginTop: 10 }}></div>
            <p className="game-hint">
              Teachers: email/password or Google. In Vercel set GOOGLE_CLIENT_ID (and add this site to Authorized JavaScript origins in Google Cloud).
            </p>
          </>
        )}

        {role === "student" && mode === "student-code" && (
          <>
            <h2>Student join</h2>
            <p className="game-hint">No Gmail needed. Enter the class code from your teacher.</p>
            <input className="answer-input" placeholder="Class code" value={classCode} onChange={(e) => setClassCode(e.target.value.toUpperCase())} />
            <p>
              <button className="primary-button" disabled={busy || !classCode.trim()} onClick={loadRoster}>Continue</button>
            </p>
          </>
        )}

        {role === "student" && mode === "roster" && !pickedStudent && (
          <>
            <h2>{rosterClass?.name || "Your class"}</h2>
            <p className="game-hint">Code {rosterClass?.code}. Click your name.</p>
            {rosterStudents.length === 0 && <p>No students in this class yet. Ask your teacher to add your name.</p>}
            <div style={{ display: "grid", gap: 8 }}>
              {rosterStudents.map((s) => (
                <button key={s.id} className="secondary-button" style={{ textAlign: "left" }} onClick={() => { setPickedStudent(s); setPassword(""); }}>
                  {s.name} {s.needsPassword ? "(new — create password)" : ""}
                </button>
              ))}
            </div>
            <p style={{ marginTop: 12 }}>
              <button className="secondary-button" onClick={() => { setMode("student-code"); setRosterStudents([]); }}>← Different code</button>
            </p>
          </>
        )}

        {role === "student" && pickedStudent && (
          <>
            <h2>{pickedStudent.needsPassword ? "Create your password" : "Welcome back, " + pickedStudent.name}</h2>
            <p className="game-hint">{pickedStudent.needsPassword ? "Choose a password for your account (min 4 characters)." : "Enter your password."}</p>
            <form onSubmit={studentLoginSubmit}>
              <input className="answer-input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={4} />
              <p>
                <button className="primary-button" type="submit" disabled={busy}>{busy ? "…" : (pickedStudent.needsPassword ? "Create password & enter" : "Sign in")}</button>
              </p>
            </form>
            <button className="secondary-button" onClick={() => setPickedStudent(null)}>← Other name</button>
          </>
        )}

        {message && <p className="game-message">{message}</p>}
      </section>
    );
  }


  return (
    <section className="classroom">
      <h1>🧮 MathSprint Classroom</h1>

      <p>
        Signed in as {user.name} ({user.role})
      </p>

      <button
        className="secondary-button"
        disabled={busy}
        onClick={signOut}
      >
        Sign out
      </button>

      {user.role === "teacher" ? (
        <>
          <h2>👩‍🏫 Teacher Dashboard</h2>

          <section className="assignment">
            <h3>🔒 Optional Arcade password</h3>

            <p>
              {arcadeEnabled
                ? "Your Arcade is password protected."
                : "Your Arcade is currently open. Students do not need a password to play."}
            </p>

            <form onSubmit={saveArcadePassword}>
              <input
                className="answer-input"
                type="password"
                placeholder="New Arcade password (minimum 8 characters)"
                value={arcadePassword}
                onChange={(e) => setArcadePassword(e.target.value)}
                minLength="8"
                required
              />

              <p>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={busy || arcadePassword.length < 8}
                >
                  {arcadeEnabled
                    ? "Change Arcade password"
                    : "Enable Arcade password"}
                </button>
              </p>
            </form>

            {arcadeEnabled && (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={disableArcadePassword}
              >
                Disable password protection
              </button>
            )}

            <p className="game-hint">
              This password protects Arcade games only. Students can
              still sign in and access their assignments without it.
            </p>
          </section>

          <h3>Teacher Dashboard — Create a classroom</h3>

          <div className="student-form">
            <input
              placeholder="Class name"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />

            <p>
              <label>Grade level:&nbsp;</label>
              <select
                className="answer-input"
                value={classGrade}
                onChange={(e) => setClassGrade(Number(e.target.value))}
                style={{ maxWidth: "140px", display: "inline-block" }}
              >
                {[1,2,3,4,5,6,7,8,9,10,11,12].map((g) => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
            </p>

            <button
              className="primary-button"
              disabled={busy || !className.trim()}
              onClick={createClass}
            >
              Create class
            </button>
          </div>

          <h3>Your classrooms</h3>
          {classes.length === 0 && <p className="game-hint">No classrooms yet. Create one above.</p>}

          {classes.map((cls) => (
            <div className="assignment" key={cls.id}>
              <h3>{cls.name} {cls.grade ? `(Grade ${cls.grade})` : ""}</h3>

              <p>
                Class code:{" "}
                <strong className="code">{cls.code}</strong>
              </p>
              <p className="game-hint">
                Students enrolled: {cls.studentCount ?? cls.students?.length ?? 0}
                {" · "}
                Assignments: {(assignments.filter(a => a.classId === cls.id) || []).length}
              </p>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                <button className="secondary-button" onClick={() => deleteClass(cls)} disabled={busy}>Delete classroom</button>
              </div>

              <h4>Add student profile (no Gmail)</h4>
              <p className="game-hint">Add each child's name. They join with the class code and pick their name.</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <input
                  className="answer-input"
                  placeholder="Student name"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  style={{ flex: 1, minWidth: 160 }}
                />
                <button className="primary-button" disabled={busy || !newStudentName.trim()} onClick={() => addStudentSlot(cls)}>
                  Add student
                </button>
              </div>

              <h3>Create a Gemini assignment for this class</h3>

              <input
                className="answer-input"
                placeholder="Assignment title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <p>
                <textarea
                  className="answer-input"
                  placeholder="Describe the maths topic and difficulty"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </p>

              <p>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
              </p>

              <button
                className="primary-button"
                disabled={busy || !prompt.trim()}
                onClick={() => createAssignment(cls)}
              >
                Generate and assign
              </button>
            </div>
          ))}

          <div className="assignment" style={{ marginBottom: 16 }}>
            <h3>Student progress over time</h3>
            <p className="game-hint">Recent submission activity across your assignments.</p>
            {(() => {
              const points = [];
              (assignments || []).forEach((a) => {
                (a.submissions || []).forEach((s) => {
                  const when = s.markedAt || s.submittedAt;
                  if (!when) return;
                  points.push({
                    name: s.studentName || s.name || "Student",
                    pct: Number(s.percent ?? s.score ?? 0),
                    when,
                  });
                });
              });
              points.sort((a, b) => new Date(a.when) - new Date(b.when));
              const last = points.slice(-12);
              if (!last.length) return <p className="game-hint">No submission history yet.</p>;
              return (
                <ul>
                  {last.map((p, i) => (
                    <li key={i}>
                      {new Date(p.when).toLocaleString()} — <strong>{p.name}</strong>: {p.pct}%
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>

          <div className="assignment" style={{ marginBottom: 16 }}>
            <h3>Classroom leaderboard</h3>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <input type="checkbox" checked={showLeaderboard} onChange={(e) => setShowLeaderboard(e.target.checked)} />
              Enable leaderboard for students
            </label>
            {showLeaderboard && (
              <div>
                <p className="game-hint" style={{ marginBottom: 8 }}>
                  Ranked by average assignment percent when submissions exist.
                </p>
                {(() => {
                  const map = {};
                  (assignments || []).forEach((a) => {
                    (a.submissions || []).forEach((s) => {
                      const name = s.studentName || s.name || "Student";
                      const pct = Number(s.percent ?? s.score ?? 0);
                      if (!map[name]) map[name] = { total: 0, n: 0 };
                      map[name].total += pct;
                      map[name].n += 1;
                    });
                  });
                  const rows = Object.entries(map)
                    .map(([name, v]) => ({ name, avg: Math.round(v.total / Math.max(1, v.n)), n: v.n }))
                    .sort((a, b) => b.avg - a.avg)
                    .slice(0, 10);
                  if (!rows.length) return <p className="game-hint">No submissions yet.</p>;
                  return (
                    <ol style={{ marginLeft: 18 }}>
                      {rows.map((r, i) => (
                        <li key={r.name} style={{ marginBottom: 4 }}>
                          <strong>{r.name}</strong> — {r.avg}% avg ({r.n} submission{r.n === 1 ? "" : "s"})
                          {i === 0 ? " 🥇" : i === 1 ? " 🥈" : i === 2 ? " 🥉" : ""}
                        </li>
                      ))}
                    </ol>
                  );
                })()}
              </div>
            )}
          </div>

          <h3>All assignments & results</h3>
          <p className="game-hint">
            Gemini marks student work automatically. Teachers only view results, averages and feedback.
          </p>

          {assignments.length === 0 && <p>No assignments yet.</p>}

          {assignments.map((a) => {
            const subs = a.submissions || [];
            const submitted = subs.length;
            const avg = submitted
              ? Math.round(subs.reduce((s, x) => s + (x.percent || x.score || 0), 0) / submitted)
              : null;
            const qCount = (a.questions || []).length;
            const qStats = [];
            for (let qi = 0; qi < qCount; qi++) {
              let right = 0, total = 0;
              subs.forEach((s) => {
                const qr = s.questionResults && s.questionResults[qi];
                if (qr && typeof qr.correct === "boolean") {
                  total += 1;
                  if (qr.correct) right += 1;
                }
              });
              qStats.push(total ? Math.round((right / total) * 100) : null);
            }
            const hardIdx = qStats
              .map((p, i) => ({ p, i }))
              .filter((x) => x.p !== null)
              .sort((a, b) => a.p - b.p)
              .slice(0, 3)
              .map((x) => x.i + 1);
            return (
              <div className="assignment" key={a.id}>
                <strong>{a.title}</strong>
                <div>{qCount} questions{a.grade ? ` · Grade ${a.grade}` : ""}</div>
                <div>Submissions: {submitted}{avg !== null ? ` · Class average: ${avg}%` : ""}</div>
                {avg !== null && (
                  <div style={{ marginTop: 6, background: "#0f172a", borderRadius: 8, overflow: "hidden", height: 10 }}>
                    <div style={{ width: avg + "%", height: "100%", background: "linear-gradient(90deg,#22d3ee,#facc15)" }} />
                  </div>
                )}
                {hardIdx.length > 0 && (
                  <p className="game-hint" style={{ marginTop: 8 }}>
                    Hardest questions: {hardIdx.map((n) => "Q" + n).join(", ")} (lowest class accuracy)
                  </p>
                )}
                {submitted > 0 && qStats.some((p) => p !== null) && (
                  <details style={{ marginTop: 8 }}>
                    <summary>Per-question class accuracy</summary>
                    <ul>
                      {qStats.map((p, i) => (
                        <li key={i}>
                          Q{i + 1}: {p === null ? "n/a" : p + "% correct"}
                          {p !== null && (
                            <span style={{ display: "inline-block", width: 80, height: 6, marginLeft: 8, background: "#1e293b", borderRadius: 4, verticalAlign: "middle" }}>
                              <span style={{ display: "block", width: p + "%", height: "100%", background: p < 50 ? "#fb7185" : "#4ade80", borderRadius: 4 }} />
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {submitted > 0 && (
                  <details style={{ marginTop: 8 }}>
                    <summary>View student results</summary>
                    <ul>
                      {subs.map((s, i) => (
                        <li key={i}>
                          {s.studentName || s.name || "Student"} — {s.percent ?? s.score ?? "?"}%
                          {s.feedback ? ` · ${s.feedback}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
        </>
      ) : (
        <>
          <h2>🎓 Student Dashboard</h2>

          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <button
              className={studentTab === "active" ? "primary-button" : "secondary-button"}
              onClick={() => { setStudentTab("active"); setActiveAssignmentId(null); setReviewResult(null); }}
            >
              My Assignments
            </button>
            <button
              className={studentTab === "finished" ? "primary-button" : "secondary-button"}
              onClick={() => { setStudentTab("finished"); setActiveAssignmentId(null); setReviewResult(null); }}
            >
              Finished Assignments
            </button>
          </div>

          {classes.length > 0 && (
            <p className="game-hint">Joined: {classes.map(c => c.name).join(", ")}</p>
          )}

          {/* Review screen after submit */}
          {reviewResult && (
            <div className="assignment">
              <h3>Results — {reviewResult.assignment.title}</h3>
              <p>
                Score:{" "}
                <strong>
                  {reviewResult.submission.percent ?? reviewResult.submission.score ?? "Pending"}%
                </strong>
              </p>
              {reviewResult.submission.rewards && (
                <p style={{ color: "#facc15" }}>
                  +{reviewResult.submission.rewards.xp} XP · +{reviewResult.submission.rewards.coins} coins
                  {" · "}Level {reviewResult.submission.rewards.level}
                </p>
              )}
              <p className="game-hint">Gemini marked this work automatically.</p>

              {(reviewResult.assignment.questions || []).map((q, i) => {
                const studentAns = reviewResult.answers[i] || "";
                const correct = q.answer || q.correct || "";
                const qr = (reviewResult.submission.questionResults && reviewResult.submission.questionResults[i]) || {};
                const explanation = qr.explanation || (reviewResult.submission.explanations && reviewResult.submission.explanations[i]) || q.explanation || "";
                const isRight = typeof qr.correct === "boolean"
                  ? qr.correct
                  : String(studentAns).trim().toLowerCase() === String(correct).trim().toLowerCase();
                return (
                  <div key={i} style={{ marginTop: 12, padding: 10, background: "rgba(0,0,0,0.25)", borderRadius: 8 }}>
                    <p><strong>Q{i + 1}.</strong> {q.question || q}</p>
                    <p>Your answer: {studentAns || "(blank)"} {isRight ? "✅" : "❌"}</p>
                    {!isRight && correct && <p>Correct answer: {correct}</p>}
                    {explanation && <p className="game-hint">{explanation}</p>}
                  </div>
                );
              })}

              <button className="primary-button" style={{ marginTop: 12 }} onClick={() => markFinished(reviewResult.assignment.id)}>
                Done — move to Finished
              </button>
            </div>
          )}

          {/* Taking an assignment — one question at a time */}
          {!reviewResult && activeAssignmentId && (() => {
            const a = assignments.find(x => x.id === activeAssignmentId);
            if (!a) return null;
            const qs = a.questions || [];
            const q = qs[currentQ];
            if (!q) return null;
            return (
              <div className="assignment">
                <button className="secondary-button" onClick={() => { setActiveAssignmentId(null); setCurrentQ(0); }}>← Back to list</button>
                <h3>{a.title}</h3>
                <p className="game-hint">Question {currentQ + 1} of {qs.length}</p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
                  {qs.map((_, i) => (
                    <button
                      key={i}
                      className={i === currentQ ? "primary-button" : "secondary-button"}
                      style={{ minWidth: 36, padding: "4px 8px" }}
                      onClick={() => setCurrentQ(i)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                <p style={{ fontSize: "1.15rem", margin: "16px 0" }}>{q.question || q}</p>

                <input
                  className="answer-input"
                  placeholder="Your answer"
                  value={answers[a.id + "-" + currentQ] || ""}
                  onChange={(e) => saveAnswerLocal(a.id, currentQ, e.target.value)}
                />

                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button className="secondary-button" disabled={currentQ === 0} onClick={() => setCurrentQ(c => Math.max(0, c - 1))}>
                    Previous
                  </button>
                  <button className="secondary-button" disabled={currentQ >= qs.length - 1} onClick={() => setCurrentQ(c => Math.min(qs.length - 1, c + 1))}>
                    Next
                  </button>
                  <button className="primary-button" disabled={busy} onClick={() => submitWork(a)}>
                    Submit assignment
                  </button>
                </div>
                <p className="game-hint">Answers are saved automatically as you type.</p>
              </div>
            );
          })()}

          {/* List views */}
          {!reviewResult && !activeAssignmentId && (
            <>
              {studentTab === "active" && (
                <>
                  <h3>Open assignments</h3>
                  {assignments.filter(a => !finishedIds.includes(a.id)).length === 0 && (
                    <p className="game-hint">No open assignments. Ask your teacher or play the Arcade!</p>
                  )}
                  {assignments.filter(a => !finishedIds.includes(a.id)).map((a) => (
                    <div className="assignment" key={a.id}>
                      <h3>{a.title}</h3>
                      <p>{(a.questions || []).length} questions</p>
                      <button className="primary-button" onClick={() => { setActiveAssignmentId(a.id); setCurrentQ(0); }}>
                        Open assignment
                      </button>
                    </div>
                  ))}
                </>
              )}

              {studentTab === "finished" && (
                <>
                  <h3>Finished assignments</h3>
                  {assignments.filter(a => finishedIds.includes(a.id)).length === 0 && (
                    <p className="game-hint">Nothing finished yet.</p>
                  )}
                  {assignments.filter(a => finishedIds.includes(a.id)).map((a) => (
                    <div className="assignment" key={a.id}>
                      <h3>{a.title}</h3>
                      <p className="game-hint">Completed — you can still reopen to review.</p>
                      <button className="secondary-button" onClick={() => { setActiveAssignmentId(a.id); setCurrentQ(0); }}>
                        Review
                      </button>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}

      {message && <p className="game-message">{message}</p>}
    </section>
  );
}

