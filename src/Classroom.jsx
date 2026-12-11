
import React, { useEffect, useState } from "react";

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
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);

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

  async function createClass() {
    await run(async () => {
      const result = await api("classes", {
        method: "POST",
        body: JSON.stringify({ name: className }),
      });

      setMessage("Class created. Code: " + result.class.code);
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

      setMessage(
        result.submission.status === "completed"
          ? "Work submitted and marked!"
          : "Work saved. Marking is pending."
      );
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

        <h2>
          {mode === "register" ? "Create your account" : "Sign in"}
        </h2>

        <form onSubmit={submitAuth}>
          {mode === "register" && (
            <>
              <input
                className="answer-input"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <p>
                <select
                  className="answer-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </p>

              {role === "student" && (
                <input
                  className="answer-input"
                  placeholder="Class code"
                  value={classCode}
                  onChange={(e) =>
                    setClassCode(e.target.value.toUpperCase())
                  }
                  required
                />
              )}
            </>
          )}

          <p>
            <input
              className="answer-input"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </p>

          <p>
            <input
              className="answer-input"
              type="password"
              placeholder="Password (at least 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength="8"
              required
            />
          </p>

          <button
            className="primary-button"
            disabled={busy}
          >
            {busy
              ? "Please wait..."
              : mode === "register"
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p>
          <button
            className="secondary-button"
            onClick={() =>
              setMode(mode === "login" ? "register" : "login")
            }
          >
            {mode === "login"
              ? "Create an account"
              : "Already have an account? Sign in"}
          </button>
        </p>

        {message && <p className="game-message">{message}</p>}

        <p className="game-hint">
          Teacher Google sign-in can be added through Google Identity
          Services using your configured client ID.
        </p>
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

          <h3>Create a classroom</h3>

          <div className="student-form">
            <input
              placeholder="Class name"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />

            <button
              className="primary-button"
              disabled={busy || !className.trim()}
              onClick={createClass}
            >
              Create class
            </button>
          </div>

          {classes.map((cls) => (
            <div className="assignment" key={cls.id}>
              <h3>{cls.name}</h3>

              <p>
                Class code:{" "}
                <strong className="code">{cls.code}</strong>
              </p>

              <h3>Create a Gemini assignment</h3>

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

          <h3>Your assignments</h3>

          {assignments.map((a) => (
            <div className="assignment" key={a.id}>
              {a.title} — {a.questions.length} questions
            </div>
          ))}
        </>
      ) : (
        <>
          <h2>🎓 Student Dashboard</h2>

          {classes.map((c) => (
            <div className="assignment" key={c.id}>
              {c.name}
            </div>
          ))}

          <h3>Your assignments</h3>

          {assignments.map((a) => (
            <div className="assignment" key={a.id}>
              <h3>{a.title}</h3>

              {a.questions.map((q, i) => (
                <div key={i}>
                  <p>{q.question}</p>

                  <input
                    className="answer-input"
                    placeholder="Your answer"
                    value={answers[a.id + "-" + i] || ""}
                    onChange={(e) =>
                      setAnswers((old) => ({
                        ...old,
                        [a.id + "-" + i]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}

              <button
                className="primary-button"
                disabled={busy}
                onClick={() => submitWork(a)}
              >
                Submit assignment
              </button>
            </div>
          ))}
        </>
      )}

      {message && <p className="game-message">{message}</p>}
    </section>
  );
}

