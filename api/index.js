
import { put, get, list } from "@vercel/blob";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const SECRET = process.env.SESSION_SECRET;
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const PREFIX = "mathsprint-v1/";

const ARCADE_COOKIE = "mathsprint_arcade_access";
const ARCADE_DURATION = 8 * 60 * 60 * 1000;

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

function safeEqual(a, b) {
  const first = Buffer.from(String(a));
  const second = Buffer.from(String(b));

  return (
    first.length === second.length &&
    crypto.timingSafeEqual(first, second)
  );
}

function appendCookie(res, cookie) {
  const current = res.getHeader("Set-Cookie");

  if (!current) {
    res.setHeader("Set-Cookie", cookie);
  } else if (Array.isArray(current)) {
    res.setHeader("Set-Cookie", [...current, cookie]);
  } else {
    res.setHeader("Set-Cookie", [current, cookie]);
  }
}

function cookieOptions(maxAge) {
  const secure =
    process.env.NODE_ENV === "production" ? "; Secure" : "";

  return (
    "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
    maxAge +
    secure
  );
}

function makeSession(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      role: user.role,
      email: user.email,
      teacherId: user.teacherId || null,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString("base64url");

  return payload + "." + sign(payload);
}

function readSignedCookie(req, name) {
  const cookies = req.headers.cookie || "";
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cookies.match(
    new RegExp("(?:^|;\\s*)" + escapedName + "=([^;]+)")
  );

  if (!match) return null;

  const parts = match[1].split(".");
  if (parts.length !== 2) return null;

  if (!safeEqual(parts[1], sign(parts[0]))) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(parts[0], "base64url").toString()
    );

    if (!payload.exp || payload.exp < Date.now()) return null;

    return payload;
  } catch {
    return null;
  }
}

function readSession(req) {
  const session = readSignedCookie(req, "mathsprint_session");
  if (!session || !session.id || !session.role) return null;
  return session;
}

function setSession(res, user) {
  appendCookie(
    res,
    "mathsprint_session=" +
      makeSession(user) +
      cookieOptions(604800)
  );
}

function makeArcadeTicket(user, settings) {
  const payload = Buffer.from(
    JSON.stringify({
      studentId: user.id,
      teacherId: user.teacherId,
      settingsUpdatedAt: settings.updatedAt,
      exp: Date.now() + ARCADE_DURATION,
    })
  ).toString("base64url");

  return payload + "." + sign(payload);
}

function setArcadeTicket(res, user, settings) {
  appendCookie(
    res,
    ARCADE_COOKIE +
      "=" +
      makeArcadeTicket(user, settings) +
      cookieOptions(28800)
  );
}

function clearCookie(res, name) {
  appendCookie(
    res,
    name + "=" + cookieOptions(0)
  );
}

function clearSession(res) {
  clearCookie(res, "mathsprint_session");
  clearCookie(res, ARCADE_COOKIE);
}

async function save(path, value) {
  return put(PREFIX + path, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: false,
    contentType: "application/json",
  });
}

async function saveOverwrite(path, value) {
  return put(PREFIX + path, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

async function read(path) {
  const result = await get(PREFIX + path, { access: "private" });

  if (!result || result.statusCode !== 200) return null;

  return JSON.parse(await new Response(result.stream).text());
}

async function records(folder) {
  const result = await list({
    prefix: PREFIX + folder,
    limit: 1000,
  });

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
    json(res, 403, {
      error: "You do not have permission for this action.",
    });
    return null;
  }

  return user;
}

function body(req) {
  return new Promise((resolve, reject) => {
    let data = "";

    req.on("data", (chunk) => {
      data += chunk;

      if (data.length > 1000000) {
        reject(new Error("Request too large"));
      }
    });

    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

function validEmail(email) {
  return (
    typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    email.length < 255
  );
}

async function findUser(email) {
  return read("users/" + hash(email.toLowerCase()) + ".json");
}

async function createUser({ name, email, password, role, teacherId }) {
  const id = randomId();

  const user = {
    id,
    name,
    email: email.toLowerCase(),
    role,
    teacherId: teacherId || null,
    createdAt: new Date().toISOString(),
  };

  if (password) {
    user.passwordHash = await bcrypt.hash(password, 12);
  }

  await save("users/" + hash(email.toLowerCase()) + ".json", user);

  return user;
}

async function ownClass(user, classId) {
  const item = await read("classes/" + classId + ".json");

  if (!item || item.deleted) return null;

  if (user.role === "teacher" && item.teacherId !== user.id) {
    return null;
  }

  if (
    user.role === "student" &&
    item.studentIds?.includes(user.id) !== true
  ) {
    // Membership records are used for student access.
    const membership = await read(
      "memberships/" + classId + "/" + user.id + ".json"
    );

    if (!membership) return null;
  }

  return item;
}

async function getArcadeSettings(teacherId) {
  return read("arcade-settings/" + teacherId + ".json");
}

function validArcadeTicket(req, user, settings) {
  const ticket = readSignedCookie(req, ARCADE_COOKIE);

  if (!ticket) return false;

  return (
    ticket.studentId === user.id &&
    ticket.teacherId === user.teacherId &&
    ticket.settingsUpdatedAt === settings.updatedAt
  );
}

async function generateQuestions(prompt, count, grade = 5) {
  if (!GEMINI_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") +
      ":generateContent?key=" +
      encodeURIComponent(GEMINI_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "Create " +
                  count +
                  " mathematics questions for Grade " + grade + ". " +
                  gradeGuardrails(grade) +
                  " Topic and instructions: " +
                  prompt +
                  ". Return ONLY valid JSON array. Each item must have " +
                  "question, answer, and explanation fields. Do not use markdown. " +
                  "Never include non-math or inappropriate content.",
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const errorDetails = await response.text();

    console.error(
      "Gemini API error:",
      response.status,
      errorDetails
    );

    throw new Error(
      "Gemini request failed with HTTP " + response.status
    );
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  const questions = JSON.parse(text || "[]");

  if (!Array.isArray(questions) || !questions.length) {
    throw new Error("Gemini returned an invalid assignment.");
  }

  return questions.slice(0, 30);
}

function gradeGuardrails(grade) {
  const g = Number(grade) || 5;
  if (g <= 2) {
    return "Use only addition and subtraction with numbers up to 20. No multiplication, division, fractions, algebra, or advanced topics. Simple age-appropriate language for early primary students.";
  }
  if (g <= 4) {
    return "Use addition, subtraction, multiplication and basic division with whole numbers appropriate for upper primary. No algebra, calculus, or advanced fractions beyond basics. Age-appropriate language.";
  }
  if (g <= 6) {
    return "Upper primary / early middle school maths only. Fractions, decimals, percentages, basic geometry OK. No calculus, trigonometry identities, or advanced algebra.";
  }
  if (g <= 8) {
    return "Middle school maths. Algebra basics, ratios, geometry OK. No calculus or university-level topics.";
  }
  return "High school maths allowed as requested, but still clear and classroom-safe. Avoid inappropriate non-math content.";
}

async function markSubmission(submission) {
  if (!GEMINI_KEY) {
    return {
      status: "pending",
      message: "Gemini marking is not configured.",
    };
  }

  const assignment = await read(
    "assignments/" + submission.assignmentId + ".json"
  );

  if (!assignment) {
    throw new Error("Assignment not found.");
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") +
      ":generateContent?key=" +
      encodeURIComponent(GEMINI_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "You are a maths teacher. Mark this student's work fairly. " +
                  gradeGuardrails(assignment.grade) + " " +
                  "Return ONLY JSON with keys: score (number correct), total (number of questions), " +
                  "percent (0-100), feedback (short overall comment), " +
                  "questionResults (array of {correct: boolean, explanation: string}). " +
                  "For each question give a brief explanation of the right answer. " +
                  "Assignment questions: " +
                  JSON.stringify(assignment.questions) +
                  " Student answers: " +
                  JSON.stringify(submission.answers),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error("Automatic marking failed.");
  }

  const data = await response.json();

  const result = JSON.parse(
    data.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
  );

  return {
    status: "completed",
    score: Number(result.score) || 0,
    total: Number(result.total) || assignment.questions.length,
    feedback: String(result.feedback || ""),
    questionResults: Array.isArray(result.questionResults)
      ? result.questionResults
      : [],
    markedAt: new Date().toISOString(),
  };
}

async function handle(req, res) {
  if (!SECRET || !TOKEN) {
    return json(res, 500, {
      error:
        "Server setup is incomplete. Check SESSION_SECRET and BLOB_READ_WRITE_TOKEN.",
    });
  }

  const url = new URL(req.url, "https://mathsprint.local");
  const route = url.pathname
    .replace(/^\/api\/?/, "")
    .replace(/\/$/, "");
  const method = req.method;

  if (method === "GET" && route === "health") {
    return json(res, 200, {
      ok: true,
      service: "MathSprint API",
    });
  }

  // --------------------------------------------------
  // ARCADE: check whether the current student is locked
  // --------------------------------------------------

  if (method === "GET" && route === "arcade-status") {
    const user = readSession(req);

    // Visitors and non-students do not have a teacher-specific lock.
    if (!user || user.role !== "student" || !user.teacherId) {
      return json(res, 200, {
        enabled: false,
        unlocked: true,
      });
    }

    const settings = await getArcadeSettings(user.teacherId);

    if (!settings || !settings.enabled) {
      return json(res, 200, {
        enabled: false,
        unlocked: true,
      });
    }

    const unlocked = validArcadeTicket(req, user, settings);

    return json(res, 200, {
      enabled: true,
      unlocked,
    });
  }

  // --------------------------------------------------
  // ARCADE: student enters the teacher's password
  // --------------------------------------------------

  if (method === "POST" && route === "arcade-unlock") {
    const user = await requireUser(req, res, "student");
    if (!user) return;

    if (!user.teacherId) {
      return json(res, 403, {
        error: "Your account is not linked to a teacher.",
      });
    }

    const settings = await getArcadeSettings(user.teacherId);

    if (!settings || !settings.enabled) {
      return json(res, 200, {
        unlocked: true,
        message: "The Arcade is open.",
      });
    }

    const b = await body(req);

    if (typeof b.password !== "string" || !b.password) {
      return json(res, 400, {
        error: "Enter the Arcade password.",
      });
    }

    const matches = await bcrypt.compare(
      b.password,
      settings.passwordHash || ""
    );

    if (!matches) {
      return json(res, 401, {
        error: "Incorrect Arcade password. Try again.",
      });
    }

    setArcadeTicket(res, user, settings);

    return json(res, 200, {
      unlocked: true,
      message: "Arcade unlocked.",
    });
  }

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  if (method === "POST" && route === "register") {
    const b = await body(req);
    const role = b.role === "student" ? "student" : "teacher";

    if (
      !b.name ||
      !validEmail(b.email) ||
      typeof b.password !== "string" ||
      b.password.length < 8
    ) {
      return json(res, 400, {
        error:
          "Enter your name, a valid email and a password of at least 8 characters.",
      });
    }

    let teacherId = null;

    if (role === "student") {
      const classes = await records("classes/");
      const cls = classes.find(
        (c) => c.code === String(b.classCode || "").toUpperCase()
      );

      if (!cls) {
        return json(res, 400, {
          error: "That class code is not valid.",
        });
      }

      teacherId = cls.teacherId;
    }

    try {
      const user = await createUser({
        name: String(b.name).slice(0, 100),
        email: b.email,
        password: b.password,
        role,
        teacherId,
      });

      if (role === "student") {
        const classes = await records("classes/");
        const cls = classes.find(
          (c) => c.code === String(b.classCode || "").toUpperCase()
        );

        await save(
          "memberships/" + cls.id + "/" + user.id + ".json",
          {
            classId: cls.id,
            studentId: user.id,
            joinedAt: new Date().toISOString(),
          }
        );
      }

      setSession(res, user);

      return json(res, 201, {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          teacherId: user.teacherId,
        },
      });
    } catch {
      return json(res, 409, {
        error:
          "An account with that email may already exist. Try signing in.",
      });
    }
  }

  if (method === "POST" && route === "login") {
    const b = await body(req);

    if (!validEmail(b.email) || typeof b.password !== "string") {
      return json(res, 400, {
        error: "Enter your email and password.",
      });
    }

    const user = await findUser(b.email);

    if (
      !user?.passwordHash ||
      !(await bcrypt.compare(b.password, user.passwordHash))
    ) {
      return json(res, 401, {
        error: "Email or password is incorrect.",
      });
    }

    setSession(res, user);

    return json(res, 200, {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teacherId: user.teacherId,
      },
    });
  }

  if (method === "POST" && route === "google") {
    const b = await body(req);

    if (!GOOGLE_CLIENT_ID || !b.credential) {
      return json(res, 400, {
        error: "Google sign-in is not configured.",
      });
    }

    const verify = await fetch(
      "https://oauth2.googleapis.com/tokeninfo?id_token=" +
        encodeURIComponent(b.credential)
    );

    if (!verify.ok) {
      return json(res, 401, {
        error: "Google sign-in could not be verified.",
      });
    }

    const claims = await verify.json();

    const verified =
      claims.email_verified === true ||
      claims.email_verified === "true";

    if (claims.aud !== GOOGLE_CLIENT_ID || !verified || !claims.email) {
      return json(res, 401, {
        error: "Google account verification failed.",
      });
    }

    let user = await findUser(claims.email);

    if (!user) {
      try {
        user = await createUser({
          name: claims.name || claims.email,
          email: claims.email,
          role: "teacher",
        });
      } catch {
        user = await findUser(claims.email);
      }
    }

    if (!user || user.role !== "teacher") {
      return json(res, 403, {
        error:
          "This Google account is not registered as a teacher.",
      });
    }

    setSession(res, user);

    return json(res, 200, {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teacherId: user.teacherId,
      },
    });
  }

  if (method === "POST" && route === "logout") {
    clearSession(res);
    return json(res, 200, { ok: true });
  }

  if (method === "GET" && route === "me") {
    const user = readSession(req);

    if (!user) {
      return json(res, 200, { user: null });
    }

    return json(res, 200, { user });
  }

  // --------------------------------------------------
  // TEACHER: ARCADE PASSWORD SETTINGS
  // --------------------------------------------------

  if (method === "GET" && route === "arcade-settings") {
    const user = await requireUser(req, res, "teacher");
    if (!user) return;

    const settings = await getArcadeSettings(user.id);

    // Never send the password hash to the browser.
    return json(res, 200, {
      enabled: Boolean(settings?.enabled),
    });
  }

  if (method === "POST" && route === "arcade-settings") {
    const user = await requireUser(req, res, "teacher");
    if (!user) return;

    const b = await body(req);

    if (b.enabled === true) {
      if (
        typeof b.password !== "string" ||
        b.password.length < 8 ||
        b.password.length > 200
      ) {
        return json(res, 400, {
          error:
            "Your Arcade password must be between 8 and 200 characters.",
        });
      }

      const passwordHash = await bcrypt.hash(b.password, 12);

      const settings = {
        teacherId: user.id,
        enabled: true,
        passwordHash,
        updatedAt: new Date().toISOString(),
      };

      await saveOverwrite(
        "arcade-settings/" + user.id + ".json",
        settings
      );

      return json(res, 200, {
        enabled: true,
        message: "Arcade password saved.",
      });
    }

    if (b.enabled === false) {
      const settings = {
        teacherId: user.id,
        enabled: false,
        passwordHash: null,
        updatedAt: new Date().toISOString(),
      };

      await saveOverwrite(
        "arcade-settings/" + user.id + ".json",
        settings
      );

      return json(res, 200, {
        enabled: false,
        message: "Arcade password disabled.",
      });
    }

    return json(res, 400, {
      error: "Choose whether Arcade password protection is enabled.",
    });
  }



  // Public: expose Google client id (OAuth client IDs are public by design)
  if (method === "GET" && route === "google-config") {
    return json(res, 200, {
      clientId: GOOGLE_CLIENT_ID || null,
      enabled: Boolean(GOOGLE_CLIENT_ID),
    });
  }

  // Public student roster (no login required)
  if (method === "POST" && route === "roster") {
    const b = await body(req);
    const code = String(b.classCode || "").toUpperCase().trim();
    const classes = await records("classes/");
    const cls = classes.find((c) => c.code === code && !c.deleted);
    if (!cls) {
      return json(res, 404, { error: "That class code is not valid." });
    }
    const mem = await records("memberships/" + cls.id + "/");
    const students = [];
    for (const m of mem) {
      const u = (await read("users/" + m.studentId + ".json")) || {};
      students.push({
        id: m.studentId,
        name: m.name || u.name || "Student",
        needsPassword: !u.passwordHash,
      });
    }
    students.sort((a, b) => a.name.localeCompare(b.name));
    return json(res, 200, {
      class: { id: cls.id, name: cls.name, code: cls.code, grade: cls.grade },
      students,
    });
  }

  // Student password set/login (no prior session required)
  if (method === "POST" && route === "student-login") {
    const b = await body(req);
    const studentId = String(b.studentId || "");
    const password = String(b.password || "");
    if (!studentId || password.length < 4) {
      return json(res, 400, {
        error: "Choose your name and enter a password (at least 4 characters).",
      });
    }
    const student = await read("users/" + studentId + ".json");
    if (!student || student.role !== "student") {
      return json(res, 404, { error: "Student not found." });
    }
    if (!student.passwordHash) {
      student.passwordHash = await bcrypt.hash(password, 10);
      student.needsPassword = false;
      await save("users/" + studentId + ".json", student);
      if (student.email) {
        await save("users/" + hash(student.email) + ".json", student);
      }
    } else {
      const ok = await bcrypt.compare(password, student.passwordHash);
      if (!ok) {
        return json(res, 401, { error: "Incorrect password." });
      }
    }
    setSession(res, student);
    return json(res, 200, {
      user: {
        id: student.id,
        name: student.name,
        role: "student",
        teacherId: student.teacherId,
        classId: student.classId,
      },
    });
  }


  // --------------------------------------------------
  // EXISTING CLASSROOM API
  // --------------------------------------------------

  const user = await requireUser(req, res);
  if (!user) return;

  if (method === "POST" && route === "classes") {
    if (user.role !== "teacher") {
      return json(res, 403, {
        error: "Teachers only.",
      });
    }

    const b = await body(req);

    const cls = {
      id: randomId(),
      teacherId: user.id,
      name: String(b.name || "My classroom").slice(0, 100),
      grade: Number(b.grade) || 5,
      code: crypto.randomBytes(4).toString("hex").toUpperCase(),
      createdAt: new Date().toISOString(),
    };

    await save("classes/" + cls.id + ".json", cls);

    return json(res, 201, { class: cls });
  }


  if (
    (method === "DELETE" && route === "classes") ||
    (method === "POST" && route === "delete-class")
  ) {
    if (user.role !== "teacher") {
      return json(res, 403, { error: "Teachers only." });
    }
    const b = await body(req);
    const cls = await ownClass(user, b.classId || b.id);
    if (!cls) {
      return json(res, 404, { error: "Class not found." });
    }
    cls.deleted = true;
    cls.deletedAt = new Date().toISOString();
    await save("classes/" + cls.id + ".json", cls);
    return json(res, 200, { ok: true, class: cls });
  }

  if (method === "GET" && route === "classes") {
    const classes = await records("classes/");

    const mine =
      user.role === "teacher"
        ? classes.filter((c) => c.teacherId === user.id && !c.deleted)
        : classes.filter((c) => c.teacherId === user.teacherId && !c.deleted);

    // Attach student counts for teachers
    if (user.role === "teacher") {
      for (const cls of mine) {
        try {
          const mem = await records("memberships/" + cls.id + "/");
          cls.studentCount = mem.length;
          cls.students = mem;
        } catch {
          cls.studentCount = 0;
        }
      }
    }

    return json(res, 200, { classes: mine });
  }

  if (method === "POST" && route === "students") {
    if (user.role !== "teacher") {
      return json(res, 403, {
        error: "Teachers only.",
      });
    }

    const b = await body(req);
    const cls = await ownClass(user, b.classId);

    if (!cls) {
      return json(res, 404, {
        error: "Class not found.",
      });
    }

    if (
      !b.name ||
      !validEmail(b.email) ||
      typeof b.password !== "string" ||
      b.password.length < 8
    ) {
      return json(res, 400, {
        error:
          "Enter the student's name, email and a password of at least 8 characters.",
      });
    }

    try {
      const student = await createUser({
        name: String(b.name).slice(0, 100),
        email: b.email,
        password: b.password,
        role: "student",
        teacherId: user.id,
      });

      await save(
        "memberships/" + cls.id + "/" + student.id + ".json",
        {
          classId: cls.id,
          studentId: student.id,
          joinedAt: new Date().toISOString(),
        }
      );

      return json(res, 201, {
        student: {
          id: student.id,
          name: student.name,
          email: student.email,
        },
      });
    } catch {
      return json(res, 409, {
        error: "That email may already have an account.",
      });
    }
  }

  if (method === "POST" && route === "assignments") {
    if (user.role !== "teacher") {
      return json(res, 403, {
        error: "Teachers only.",
      });
    }

    const b = await body(req);
    const cls = await ownClass(user, b.classId);

    if (!cls) {
      return json(res, 404, {
        error: "Class not found.",
      });
    }

    let questions = b.questions;

    if (b.generateWithAI) {
      questions = await generateQuestions(
        String(b.prompt || "General mathematics"),
        Math.min(30, Math.max(1, Number(b.count) || 10)),
        Number(b.grade || cls.grade || 5)
      );
    }

    if (!Array.isArray(questions) || !questions.length) {
      return json(res, 400, {
        error: "Add questions or use Gemini to generate them.",
      });
    }

    const assignment = {
      id: randomId(),
      classId: cls.id,
      teacherId: user.id,
      title: String(b.title || "Math assignment").slice(0, 150),
      grade: Number(b.grade || cls.grade || 5),
      questions: questions.slice(0, 30),
      createdAt: new Date().toISOString(),
    };

    await save(
      "assignments/" + assignment.id + ".json",
      assignment
    );

    return json(res, 201, { assignment });
  }

  if (method === "GET" && route === "assignments") {
    const classes = await records("classes/");
    let allowed = [];

    if (user.role === "teacher") {
      allowed = classes
        .filter((c) => c.teacherId === user.id && !c.deleted)
        .map((c) => c.id);
    } else {
      // Students: classes they are members of
      const allMemFolders = [];
      for (const c of classes) {
        if (c.deleted) continue;
        try {
          const mem = await read("memberships/" + c.id + "/" + user.id + ".json");
          if (mem) allowed.push(c.id);
        } catch {}
      }
      // fallback teacherId link
      if (!allowed.length) {
        allowed = classes
          .filter((c) => c.teacherId === user.teacherId && !c.deleted)
          .map((c) => c.id);
      }
    }

    const all = await records("assignments/");
    const filtered = all.filter((a) => allowed.includes(a.classId));

    let results = [];
    try {
      results = await records("results/");
    } catch {}

    const withSubs = filtered.map((a) => {
      const submissions = results
        .filter((r) => r.assignmentId === a.id)
        .map((r) => ({
          ...r,
          studentName: r.studentName || r.name || "Student",
          percent: r.percent ?? r.score ?? null,
        }));
      return { ...a, submissions };
    });

    return json(res, 200, {
      assignments: withSubs,
    });
  }

  if (method === "POST" && route === "submit") {
    if (user.role !== "student") {
      return json(res, 403, {
        error: "Student accounts only.",
      });
    }

    const b = await body(req);

    const assignment = await read(
      "assignments/" + b.assignmentId + ".json"
    );

    if (!assignment) {
      return json(res, 404, {
        error: "Assignment not found.",
      });
    }

    const membership = await read(
      "memberships/" + assignment.classId + "/" + user.id + ".json"
    );

    if (!membership) {
      return json(res, 403, {
        error: "You are not in this assignment's class.",
      });
    }

    if (!Array.isArray(b.answers) || b.answers.length > 30) {
      return json(res, 400, {
        error: "Invalid answers.",
      });
    }

    const key = String(b.idempotencyKey || randomId()).slice(0, 100);

    const submissionId = hash(
      user.id + ":" + assignment.id + ":" + key
    );

    const existing = await read(
      "submissions/" + submissionId + ".json"
    );

    if (existing) {
      return json(res, 200, {
        submission: existing,
        duplicate: true,
      });
    }

    const submission = {
      id: submissionId,
      assignmentId: assignment.id,
      classId: assignment.classId,
      studentId: user.id,
      answers: b.answers,
      status: "pending",
      submittedAt: new Date().toISOString(),
    };

    try {
      await save(
        "submissions/" + submissionId + ".json",
        submission
      );
    } catch {
      const saved = await read(
        "submissions/" + submissionId + ".json"
      );

      if (saved) {
        return json(res, 200, {
          submission: saved,
          duplicate: true,
        });
      }

      throw new Error("Could not save submission.");
    }

    await save("queue/" + submissionId + ".json", {
      id: submissionId,
      status: "pending",
      createdAt: new Date().toISOString(),
    });

    try {
      const result = await markSubmission(submission);
      const percent = Number(result.percent);
      const safePercent = Number.isFinite(percent)
        ? percent
        : Math.round(((Number(result.score) || 0) / Math.max(1, Number(result.total) || 1)) * 100);

      const marked = {
        ...submission,
        ...result,
        percent: safePercent,
        studentName: user.name || user.email || "Student",
      };

      await save(
        "results/" + submissionId + ".json",
        marked
      );

      // Award XP + coins based on performance (never spent XP)
      try {
        const userPath = "users/" + user.id + ".json";
        const fullUser = (await read(userPath)) || { id: user.id };
        const earnedXp = Math.max(5, Math.round(safePercent / 5)); // 5–20 XP
        const earnedCoins = Math.max(2, Math.round(safePercent / 10)); // 2–10 coins
        fullUser.xp = (Number(fullUser.xp) || 0) + earnedXp;
        fullUser.coins = (Number(fullUser.coins) || 0) + earnedCoins;
        fullUser.level = Math.floor((fullUser.xp || 0) / 100) + 1;
        fullUser.stats = fullUser.stats || {};
        fullUser.stats.assignmentsCompleted = (fullUser.stats.assignmentsCompleted || 0) + 1;
        await save(userPath, fullUser);
        marked.rewards = { xp: earnedXp, coins: earnedCoins, totalXp: fullUser.xp, totalCoins: fullUser.coins, level: fullUser.level };
      } catch (e) {
        // non-fatal
      }

      return json(res, 201, {
        submission: marked,
      });
    } catch {
      return json(res, 202, {
        submission,
        message:
          "Your work was saved. Marking is pending and can be retried.",
      });
    }
  }

  if (method === "GET" && route === "results") {
    const all = await records("results/");
    const submissions = await records("submissions/");

    const visible =
      user.role === "teacher"
        ? all.filter(
            (r) =>
              r.classId &&
              submissions.some(
                (s) =>
                  s.id === r.id &&
                  s.studentId &&
                  s.classId === r.classId
              )
          )
        : all.filter((r) => r.studentId === user.id);

    return json(res, 200, { results: visible });
  }


  // Teacher creates a student seat (name only, no Gmail)
  if (method === "POST" && route === "student-slot") {
    if (user.role !== "teacher") {
      return json(res, 403, { error: "Teachers only." });
    }
    const b = await body(req);
    const cls = await ownClass(user, b.classId);
    if (!cls || cls.deleted) {
      return json(res, 404, { error: "Class not found." });
    }
    const name = String(b.name || "").trim().slice(0, 100);
    if (!name) {
      return json(res, 400, { error: "Enter the student's name." });
    }
    const id = randomId();
    const syntheticEmail = id + "@students.mathsprint.local";
    const student = {
      id,
      name,
      email: syntheticEmail,
      role: "student",
      teacherId: user.id,
      passwordHash: null,
      needsPassword: true,
      classId: cls.id,
      createdAt: new Date().toISOString(),
    };
    await save("users/" + id + ".json", student);
    // also index by synthetic email hash for compatibility
    await save("users/" + hash(syntheticEmail) + ".json", student);
    await save("memberships/" + cls.id + "/" + id + ".json", {
      classId: cls.id,
      studentId: id,
      name,
      joinedAt: new Date().toISOString(),
    });
    return json(res, 201, {
      student: { id, name, classId: cls.id, needsPassword: true },
    });
  }


  if (method === "GET" && route === "students") {
    if (user.role !== "teacher") {
      return json(res, 403, {
        error: "Teachers only.",
      });
    }

    const classes = (await records("classes/")).filter(
      (c) => c.teacherId === user.id
    );

    const memberships = [];

    for (const cls of classes) {
      const found = await records("memberships/" + cls.id + "/");

      for (const m of found) {
        const allUsers = await records("users/");
        const student = allUsers.find((u) => u.id === m.studentId);

        if (student) {
          memberships.push({
            id: student.id,
            name: student.name,
            email: student.email,
            classId: cls.id,
          });
        }
      }
    }

    return json(res, 200, {
      students: memberships,
    });
  }

  return json(res, 404, {
    error: "API route not found.",
  });
}

export default async function handler(req, res) {
  try {
    await handle(req, res);
  } catch (error) {
    console.error("MathSprint API error:", error);

    if (!res.headersSent) {
      json(res, 500, {
        error:
          error.message || "An unexpected server error occurred.",
      });
    }
  }
}
