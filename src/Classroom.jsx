
import React, { useState } from "react";

export default function Classroom() {
  const [role, setRole] = useState("");
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("");
  const [joined, setJoined] = useState(false);
  const [assignments, setAssignments] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("mathsprint_assignments") || "[]");
    } catch {
      return [];
    }
  });
  const [newAssignment, setNewAssignment] = useState("");

  function saveAssignments(updated) {
    setAssignments(updated);
    localStorage.setItem("mathsprint_assignments", JSON.stringify(updated));
  }

  function createClass() {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    setClassCode(code);
    localStorage.setItem("mathsprint_class_code", code);
  }

  function joinClass() {
    const savedCode = localStorage.getItem("mathsprint_class_code");
    if (classCode.trim().toUpperCase() === savedCode) {
      setJoined(true);
    } else {
      alert("That class code is incorrect.");
    }
  }

  function addAssignment() {
    if (!newAssignment.trim()) return;
    saveAssignments([
      ...assignments,
      {
        id: Date.now(),
        title: newAssignment.trim(),
        completed: false
      }
    ]);
    setNewAssignment("");
  }

  function completeAssignment(id) {
    saveAssignments(assignments.map(a =>
      a.id === id ? { ...a, completed: true } : a
    ));
  }

  if (!role) {
    return (
      <div className="classroom">
        <h1>🏫 MathSprint Classroom</h1>
        <p>Welcome! Choose your account type.</p>
        <button onClick={() => setRole("student")}>🎓 Student</button>
        <button onClick={() => setRole("teacher")}>👩‍🏫 Teacher</button>
      </div>
    );
  }

  return (
    <div className="classroom">
      <style>{`
        .classroom {
          max-width: 800px;
          margin: 30px auto;
          padding: 28px;
          background: #111a35;
          color: white;
          border: 1px solid #38bdf855;
          border-radius: 18px;
          text-align: center;
        }
        .classroom input {
          padding: 13px;
          margin: 8px;
          border-radius: 8px;
          border: 1px solid #38bdf8;
          background: #080b20;
          color: white;
        }
        .classroom button {
          padding: 12px 18px;
          margin: 8px;
          border: 0;
          border-radius: 8px;
          background: #38bdf8;
          color: #08111f;
          font-weight: bold;
          cursor: pointer;
        }
        .classroom .assignment {
          padding: 14px;
          margin: 10px 0;
          background: #080b20;
          border-radius: 10px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .classroom .code {
          font-size: 32px;
          color: #facc15;
          letter-spacing: 5px;
        }
      `}</style>

      <h1>🏫 {role === "teacher" ? "Teacher Dashboard" : "Student Dashboard"}</h1>

      <button onClick={() => {
        setRole("");
        setJoined(false);
      }}>Switch Account Type</button>

      <div>
        <input
          placeholder="Your name"
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </div>

      {role === "teacher" ? (
        <>
          <h2>Your Classroom</h2>
          <button onClick={createClass}>Generate Class Code</button>
          {classCode && <p className="code">{classCode}</p>}

          <h2>Create Assignment</h2>
          <input
            placeholder="Assignment name"
            value={newAssignment}
            onChange={e => setNewAssignment(e.target.value)}
          />
          <button onClick={addAssignment}>Add Assignment</button>

          <h2>Assignments</h2>
          {assignments.map(a => (
            <div className="assignment" key={a.id}>
              <span>{a.title}</span>
              <span>{a.completed ? "Completed" : "Assigned"}</span>
            </div>
          ))}
        </>
      ) : (
        <>
          <h2>Join a Classroom</h2>
          <input
            placeholder="Enter class code"
            value={classCode}
            onChange={e => setClassCode(e.target.value)}
          />
          <button onClick={joinClass}>Join Class</button>

          {joined && (
            <>
              <h2>📚 Your Assignments</h2>
              {assignments.length === 0 && <p>No assignments yet.</p>}
              {assignments.map(a => (
                <div className="assignment" key={a.id}>
                  <span>{a.title}</span>
                  {a.completed ? (
                    <span>✅ Done</span>
                  ) : (
                    <button onClick={() => completeAssignment(a.id)}>
                      Complete
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
