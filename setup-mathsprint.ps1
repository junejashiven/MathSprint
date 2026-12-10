
$ErrorActionPreference = "Stop"

Write-Host "`n=== MathSprint setup ===" -ForegroundColor Cyan

# Confirm that this is the project folder.
if (!(Test-Path ".\package.json") -or !(Test-Path ".\src")) {
    throw "Open PowerShell inside your MathSprint project folder first."
}

# Back up files that this script changes.
$backup = ".\mathsprint-backup-" + (Get-Date -Format "yyyyMMdd-HHmmss")
New-Item -ItemType Directory -Force -Path $backup | Out-Null

foreach ($file in @(
    "package.json",
    "vercel.json",
    "src\Classroom.jsx",
    "index.html"
)) {
    if (Test-Path $file) {
        $destination = Join-Path $backup $file
        New-Item -ItemType Directory -Force -Path (Split-Path $destination) | Out-Null
        Copy-Item $file $destination -Force
    }
}

New-Item -ItemType Directory -Force -Path ".\api" | Out-Null

# Add required dependencies without removing existing dependencies.
$package = Get-Content ".\package.json" -Raw | ConvertFrom-Json
if (!$package.dependencies) {
    $package | Add-Member -NotePropertyName dependencies -NotePropertyValue ([PSCustomObject]@{})
}
$package.dependencies | Add-Member -Force -NotePropertyName "@vercel/blob" -NotePropertyValue "^2.3.1"
$package.dependencies | Add-Member -Force -NotePropertyName "bcryptjs" -NotePropertyValue "^3.0.2"
$package | ConvertTo-Json -Depth 30 | Set-Content ".\package.json" -Encoding UTF8

# Vercel routes API requests to one backend handler.
@'
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    { "source": "/api/:path*", "destination": "/api/index.js" }
  ]
}
'@ | Set-Content ".\vercel.json" -Encoding UTF8

# Backend: accounts, sessions, classrooms, assignments, submissions and marking.
@'
import { put, get, list } from "@vercel/blob";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const SECRET = process.env.SESSION_SECRET;
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const PREFIX = "mathsprint-v1/";

function json(res, status, data) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function randomId() {
  return crypto.randomUUID();
}

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function sign(value) {
  return crypto.createHmac("sha256", SECRET).update(value).digest("hex");
}

function makeSession(user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    role: user.role,
    email: user.email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  })).toString("base64url");

  return payload + "." + sign(payload);
}

function readSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/mathsprint_session=([^;]+)/);
  if (!match) return null;

  const parts = match[1].split(".");
  if (parts.length !== 2) return null;

  const expected = sign(parts[0]);
  const a = Buffer.from(parts[1]);
  const b = Buffer.from(expected);

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const user = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    if (user.exp < Date.now()) return null;
    return user;
  } catch {
    return null;
  }
}

function setSession(res, user) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie",
    "mathsprint_session=" + makeSession(user) +
    "; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800" + secure
  );
}

function clearSession(res) {
  res.setHeader("Set-Cookie",
    "mathsprint_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
  );
}

async function save(path, value) {
  return put(PREFIX + path, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: false,
    contentType: "application/json"
  });
}

async function read(path) {
  const result = await get(PREFIX + path, { access: "private" });
  if (!result || result.statusCode !== 200) return null;
  return JSON.parse(await new Response(result.stream).text());
}

async function records(folder) {
  const result = await list({ prefix: PREFIX + folder, limit: 1000 });
  const output = [];
  for (const item of result.blobs || []) {
    const name = item.pathname.slice(PREFIX.length);
    const value = await read(name);
    if (value) output.push(value);
  }
  return output;
}

async function requireUser(req, res, role) {
  const user = readSession(req);
  if (!user) {
    json(res, 401, { error: "Please sign in first." });
    return null;
  }
  if (role && user.role !== role) {
    json(res, 403, { error: "You do not have permission for this action." });
    return null;
  }
  return user;
}

function body(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > 1000000) reject(new Error("Request too large"));
    });
    req.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

function validEmail(email) {
  return typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    email.length < 255;
}

async function findUser(email) {
  return read("users/" + hash(email.toLowerCase()) + ".json");
}

async function createUser({ name, email, password, role, teacherId }) {
  const id = randomId();
  const user = {
    id, name, email: email.toLowerCase(), role,
    teacherId: teacherId || null,
    createdAt: new Date().toISOString()
  };

  if (password) user.passwordHash = await bcrypt.hash(password, 12);

  await save("users/" + hash(email.toLowerCase()) + ".json", user);
  return user;
}

async function ownClass(user, classId) {
  const item = await read("classes/" + classId + ".json");
  if (!item) return null;
  if (user.role === "teacher" && item.teacherId !== user.id) return null;
  if (user.role === "student" && item.studentIds?.includes(user.id) !== true) return null;
  return item;
}

async function generateQuestions(prompt, count) {
  if (!GEMINI_KEY) throw new Error("GEMINI_API_KEY is not configured.");

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    (process.env.GEMINI_MODEL || "gemini-2.5-flash") +
    ":generateContent?key=" + encodeURIComponent(GEMINI_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text:
              "Create " + count + " age-appropriate mathematics questions. " +
              "Topic and instructions: " + prompt +
              ". Return ONLY valid JSON array. Each item must have " +
              "question, answer, and explanation fields. Do not use markdown."
          }]
        }],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );

  if (!response.ok) throw new Error("Gemini could not generate the assignment.");
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  const questions = JSON.parse(text || "[]");
  if (!Array.isArray(questions) || !questions.length) {
    throw new Error("Gemini returned an invalid assignment.");
  }
  return questions.slice(0, 30);
}

async function markSubmission(submission) {
  if (!GEMINI_KEY) {
    return { status: "pending", message: "Gemini marking is not configured." };
  }

  const assignment = await read("assignments/" + submission.assignmentId + ".json");
  if (!assignment) throw new Error("Assignment not found.");

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    (process.env.GEMINI_MODEL || "gemini-2.5-flash") +
    ":generateContent?key=" + encodeURIComponent(GEMINI_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: "Mark this student's mathematics work. Be fair. " +
              "Return JSON with score, total, feedback, and questionResults. " +
              "Assignment: " + JSON.stringify(assignment.questions) +
              " Student answers: " + JSON.stringify(submission.answers)
          }]
        }],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );

  if (!response.ok) throw new Error("Automatic marking failed.");
  const data = await response.json();
  const result = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}");

  return {
    status: "completed",
    score: Number(result.score) || 0,
    total: Number(result.total) || assignment.questions.length,
    feedback: String(result.feedback || ""),
    questionResults: Array.isArray(result.questionResults) ? result.questionResults : [],
    markedAt: new Date().toISOString()
  };
}

async function handle(req, res) {
  if (!SECRET || !TOKEN) {
    return json(res, 500, { error: "Server setup is incomplete. Check SESSION_SECRET and BLOB_READ_WRITE_TOKEN." });
  }

  const url = new URL(req.url, "https://mathsprint.local");
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const method = req.method;

  if (method === "GET" && route === "health") {
    return json(res, 200, { ok: true, service: "MathSprint API" });
  }

  if (method === "POST" && route === "register") {
    const b = await body(req);
    const role = b.role === "student" ? "student" : "teacher";

    if (!b.name || !validEmail(b.email) || typeof b.password !== "string" || b.password.length < 8) {
      return json(res, 400, { error: "Enter your name, a valid email and a password of at least 8 characters." });
    }

    let teacherId = null;
    if (role === "student") {
      const classes = await records("classes/");
      const cls = classes.find(c => c.code === String(b.classCode || "").toUpperCase());
      if (!cls) return json(res, 400, { error: "That class code is not valid." });
      teacherId = cls.teacherId;
    }

    try {
      const user = await createUser({
        name: String(b.name).slice(0, 100),
        email: b.email,
        password: b.password,
        role,
        teacherId
      });

      if (role === "student") {
        const classes = await records("classes/");
        const cls = classes.find(c => c.code === String(b.classCode || "").toUpperCase());
        cls.studentIds = [...new Set([...(cls.studentIds || []), user.id])];
        // Store membership as a separate record to avoid overwriting the class.
        await save("memberships/" + cls.id + "/" + user.id + ".json", {
          classId: cls.id, studentId: user.id, joinedAt: new Date().toISOString()
        });
      }

      setSession(res, user);
      return json(res, 201, { user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch {
      return json(res, 409, { error: "An account with that email may already exist. Try signing in." });
    }
  }

  if (method === "POST" && route === "login") {
    const b = await body(req);
    if (!validEmail(b.email) || typeof b.password !== "string") {
      return json(res, 400, { error: "Enter your email and password." });
    }

    const user = await findUser(b.email);
    if (!user?.passwordHash || !(await bcrypt.compare(b.password, user.passwordHash))) {
      return json(res, 401, { error: "Email or password is incorrect." });
    }

    setSession(res, user);
    return json(res, 200, { user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  if (method === "POST" && route === "google") {
    const b = await body(req);
    if (!GOOGLE_CLIENT_ID || !b.credential) {
      return json(res, 400, { error: "Google sign-in is not configured." });
    }

    const verify = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(b.credential));
    if (!verify.ok) return json(res, 401, { error: "Google sign-in could not be verified." });

    const claims = await verify.json();
    if (claims.aud !== GOOGLE_CLIENT_ID || claims.email_verified !== "true") {
      return json(res, 401, { error: "Google account verification failed." });
    }

    let user = await findUser(claims.email);
    if (!user) {
      try {
        user = await createUser({
          name: claims.name || claims.email,
          email: claims.email,
          role: "teacher"
        });
      } catch {
        user = await findUser(claims.email);
      }
    }

    if (!user || user.role !== "teacher") {
      return json(res, 403, { error: "This Google account is not registered as a teacher." });
    }

    setSession(res, user);
    return json(res, 200, { user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  if (method === "POST" && route === "logout") {
    clearSession(res);
    return json(res, 200, { ok: true });
  }

  if (method === "GET" && route === "me") {
    const user = readSession(req);
    if (!user) return json(res, 200, { user: null });
    return json(res, 200, { user });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  if (method === "POST" && route === "classes") {
    if (user.role !== "teacher") return json(res, 403, { error: "Teachers only." });
    const b = await body(req);
    const cls = {
      id: randomId(),
      teacherId: user.id,
      name: String(b.name || "My classroom").slice(0, 100),
      code: crypto.randomBytes(4).toString("hex").toUpperCase(),
      createdAt: new Date().toISOString()
    };
    await save("classes/" + cls.id + ".json", cls);
    return json(res, 201, { class: cls });
  }

  if (method === "GET" && route === "classes") {
    const classes = await records("classes/");
    const mine = user.role === "teacher"
      ? classes.filter(c => c.teacherId === user.id)
      : classes.filter(c => c.teacherId === user.teacherId);
    return json(res, 200, { classes: mine });
  }

  if (method === "POST" && route === "students") {
    if (user.role !== "teacher") return json(res, 403, { error: "Teachers only." });
    const b = await body(req);
    const cls = await ownClass(user, b.classId);
    if (!cls) return json(res, 404, { error: "Class not found." });
    if (!b.name || !validEmail(b.email) || typeof b.password !== "string" || b.password.length < 8) {
      return json(res, 400, { error: "Enter the student's name, email and a password of at least 8 characters." });
    }

    try {
      const student = await createUser({
        name: String(b.name).slice(0, 100),
        email: b.email,
        password: b.password,
        role: "student",
        teacherId: user.id
      });
      await save("memberships/" + cls.id + "/" + student.id + ".json", {
        classId: cls.id, studentId: student.id, joinedAt: new Date().toISOString()
      });
      return json(res, 201, { student: { id: student.id, name: student.name, email: student.email } });
    } catch {
      return json(res, 409, { error: "That email may already have an account." });
    }
  }

  if (method === "POST" && route === "assignments") {
    if (user.role !== "teacher") return json(res, 403, { error: "Teachers only." });
    const b = await body(req);
    const cls = await ownClass(user, b.classId);
    if (!cls) return json(res, 404, { error: "Class not found." });

    let questions = b.questions;
    if (b.generateWithAI) questions = await generateQuestions(String(b.prompt || "General mathematics"), Math.min(30, Math.max(1, Number(b.count) || 10)));
    if (!Array.isArray(questions) || !questions.length) {
      return json(res, 400, { error: "Add questions or use Gemini to generate them." });
    }

    const assignment = {
      id: randomId(),
      classId: cls.id,
      teacherId: user.id,
      title: String(b.title || "Math assignment").slice(0, 150),
      questions: questions.slice(0, 30),
      createdAt: new Date().toISOString()
    };
    await save("assignments/" + assignment.id + ".json", assignment);
    return json(res, 201, { assignment });
  }

  if (method === "GET" && route === "assignments") {
    const classes = await records("classes/");
    const allowed = user.role === "teacher"
      ? classes.filter(c => c.teacherId === user.id).map(c => c.id)
      : classes.filter(c => c.teacherId === user.teacherId).map(c => c.id);
    const all = await records("assignments/");
    return json(res, 200, {
      assignments: all.filter(a => allowed.includes(a.classId))
    });
  }

  if (method === "POST" && route === "submit") {
    if (user.role !== "student") return json(res, 403, { error: "Student accounts only." });
    const b = await body(req);
    const assignment = await read("assignments/" + b.assignmentId + ".json");
    if (!assignment) return json(res, 404, { error: "Assignment not found." });

    const membership = await read("memberships/" + assignment.classId + "/" + user.id + ".json");
    if (!membership) return json(res, 403, { error: "You are not in this assignment's class." });

    if (!Array.isArray(b.answers) || b.answers.length > 30) {
      return json(res, 400, { error: "Invalid answers." });
    }

    // Each submission has its own unique, immutable record.
    // An idempotency key prevents the same browser submission being saved twice.
    const key = String(b.idempotencyKey || randomId()).slice(0, 100);
    const submissionId = hash(user.id + ":" + assignment.id + ":" + key);
    const existing = await read("submissions/" + submissionId + ".json");
    if (existing) return json(res, 200, { submission: existing, duplicate: true });

    const submission = {
      id: submissionId,
      assignmentId: assignment.id,
      classId: assignment.classId,
      studentId: user.id,
      answers: b.answers,
      status: "pending",
      submittedAt: new Date().toISOString()
    };

    try {
      await save("submissions/" + submissionId + ".json", submission);
    } catch {
      const saved = await read("submissions/" + submissionId + ".json");
      if (saved) return json(res, 200, { submission: saved, duplicate: true });
      throw new Error("Could not save submission.");
    }

    // Independent queue item; simultaneous students never write to one shared queue file.
    await save("queue/" + submissionId + ".json", {
      id: submissionId, status: "pending", createdAt: new Date().toISOString()
    });

    try {
      const result = await markSubmission(submission);
      const marked = { ...submission, ...result };
      await save("results/" + submissionId + ".json", marked);
      return json(res, 201, { submission: marked });
    } catch (error) {
      return json(res, 202, {
        submission,
        message: "Your work was saved. Marking is pending and can be retried."
      });
    }
  }

  if (method === "GET" && route === "results") {
    const all = await records("results/");
    const submissions = await records("submissions/");
    const visible = user.role === "teacher"
      ? all.filter(r => r.classId && submissions.some(s => s.id === r.id && s.studentId && s.classId === r.classId))
      : all.filter(r => r.studentId === user.id);
    return json(res, 200, { results: visible });
  }

  if (method === "GET" && route === "students") {
    if (user.role !== "teacher") return json(res, 403, { error: "Teachers only." });
    const classes = (await records("classes/")).filter(c => c.teacherId === user.id);
    const memberships = [];
    for (const cls of classes) {
      const found = await records("memberships/" + cls.id + "/");
      for (const m of found) {
        const student = (await records("users/")).find(u => u.id === m.studentId);
        if (student) memberships.push({
          id: student.id, name: student.name, email: student.email, classId: cls.id
        });
      }
    }
    return json(res, 200, { students: memberships });
  }

  return json(res, 404, { error: "API route not found." });
}

export default async function handler(req, res) {
  try {
    await handle(req, res);
  } catch (error) {
    console.error("MathSprint API error:", error);
    if (!res.headersSent) {
      json(res, 500, { error: error.message || "An unexpected server error occurred." });
    }
  }
}
'@ | Set-Content ".\api\index.js" -Encoding UTF8

# Classroom interface. Existing game components are not touched.
@'
import React, { useEffect, useState } from "react";

const api = async (path, options = {}) => {
  const response = await fetch("/api/" + path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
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
    }
  }

  useEffect(() => { refresh().catch(e => setMessage(e.message)); }, []);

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
      const result = await api(mode === "register" ? "register" : "login", {
        method: "POST",
        body: JSON.stringify({
          name, email, password, role, classCode
        })
      });
      setUser(result.user);
      setMessage("Welcome to MathSprint!");
    });
  }

  async function createClass() {
    await run(async () => {
      const result = await api("classes", {
        method: "POST", body: JSON.stringify({ name: className })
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
          classId: cls.id, title, prompt, count, generateWithAI: true
        })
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
          answers: assignment.questions.map((q, i) => answers[assignment.id + "-" + i] || ""),
          idempotencyKey: crypto.randomUUID()
        })
      });
      setMessage(result.submission.status === "completed"
        ? "Work submitted and marked!"
        : "Work saved. Marking is pending.");
    });
  }

  if (!user) {
    return (
      <section className="classroom">
        <h1>🏫 MathSprint Classroom</h1>
        <h2>{mode === "register" ? "Create your account" : "Sign in"}</h2>
        <form onSubmit={submitAuth}>
          {mode === "register" && <>
            <input className="answer-input" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} required />
            <p>
              <select className="answer-input" value={role} onChange={e => setRole(e.target.value)}>
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </p>
            {role === "student" && <input className="answer-input" placeholder="Class code" value={classCode} onChange={e => setClassCode(e.target.value.toUpperCase())} required />}
          </>}
          <p><input className="answer-input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required /></p>
          <p><input className="answer-input" type="password" placeholder="Password (at least 8 characters)" value={password} onChange={e => setPassword(e.target.value)} minLength="8" required /></p>
          <button className="primary-button" disabled={busy}>{busy ? "Please wait..." : mode === "register" ? "Create account" : "Sign in"}</button>
        </form>
        <p>
          <button className="secondary-button" onClick={() => setMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "Create an account" : "Already have an account? Sign in"}
          </button>
        </p>
        {message && <p className="game-message">{message}</p>}
        <p className="game-hint">Teacher Google sign-in can be added through Google Identity Services using your configured client ID.</p>
      </section>
    );
  }

  return (
    <section className="classroom">
      <h1>🏫 MathSprint Classroom</h1>
      <p>Signed in as {user.name} ({user.role})</p>
      <button className="secondary-button" disabled={busy} onClick={() => run(async () => {
        await api("logout", { method: "POST", body: "{}" });
        setUser(null);
      })}>Sign out</button>

      {user.role === "teacher" ? <>
        <h2>👩‍🏫 Teacher Dashboard</h2>
        <h3>Create a classroom</h3>
        <div className="student-form">
          <input placeholder="Class name" value={className} onChange={e => setClassName(e.target.value)} />
          <button className="primary-button" disabled={busy || !className.trim()} onClick={createClass}>Create class</button>
        </div>
        {classes.map(cls => <div className="assignment" key={cls.id}>
          <h3>{cls.name}</h3>
          <p>Class code: <strong className="code">{cls.code}</strong></p>
          <h3>Create a Gemini assignment</h3>
          <input className="answer-input" placeholder="Assignment title" value={title} onChange={e => setTitle(e.target.value)} />
          <p><textarea className="answer-input" placeholder="Describe the maths topic and difficulty" value={prompt} onChange={e => setPrompt(e.target.value)} /></p>
          <p><input type="number" min="1" max="30" value={count} onChange={e => setCount(Number(e.target.value))} /></p>
          <button className="primary-button" disabled={busy || !prompt.trim()} onClick={() => createAssignment(cls)}>Generate and assign</button>
        </div>)}
        <h3>Your assignments</h3>
        {assignments.map(a => <div className="assignment" key={a.id}>{a.title} — {a.questions.length} questions</div>)}
      </> : <>
        <h2>🎓 Student Dashboard</h2>
        {classes.map(c => <div className="assignment" key={c.id}>{c.name}</div>)}
        <h3>Your assignments</h3>
        {assignments.map(a => <div className="assignment" key={a.id}>
          <h3>{a.title}</h3>
          {a.questions.map((q, i) => <div key={i}>
            <p>{q.question}</p>
            <input className="answer-input" placeholder="Your answer" value={answers[a.id + "-" + i] || ""} onChange={e => setAnswers(old => ({ ...old, [a.id + "-" + i]: e.target.value }))} />
          </div>)}
          <button className="primary-button" disabled={busy} onClick={() => submitWork(a)}>Submit assignment</button>
        </div>)}
      </>}
      {message && <p className="game-message">{message}</p>}
    </section>
  );
}
'@ | Set-Content ".\src\Classroom.jsx" -Encoding UTF8

# Ensure the existing favicon is used, without replacing the SVG.
if (Test-Path ".\public\favicon.svg") {
    $html = Get-Content ".\index.html" -Raw
    if ($html -match '(?i)<link[^>]+rel=["'']icon["''][^>]*>') {
        $html = [regex]::Replace(
            $html,
            '(?i)<link[^>]+rel=["'']icon["''][^>]*>',
            '<link rel="icon" type="image/svg+xml" href="/favicon.svg">'
        )
    } else {
        $html = $html -replace '(?i)</head>', '<link rel="icon" type="image/svg+xml" href="/favicon.svg"></head>'
    }
    Set-Content ".\index.html" $html -Encoding UTF8
}

Write-Host "`nFiles created. Installing dependencies..." -ForegroundColor Green
npm install

Write-Host "`n=== MathSprint setup finished ===" -ForegroundColor Green
Write-Host "Backup folder: $backup"
Write-Host "Next run: npm run build"
Write-Host "Then commit and deploy the project to Vercel."
