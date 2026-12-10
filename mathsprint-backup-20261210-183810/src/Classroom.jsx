import React, { useState } from "react";

export default function Classroom({ initialRole = "student" }) {
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("");
  const [joined, setJoined] = useState(false);

  const [assignments, setAssignments] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("mathsprint_assignments") || "[]"
      );
    } catch {
      return [];
    }
  });

  const [newAssignment, setNewAssignment] = useState("");

  function saveAssignments(updated) {
    setAssignments(updated);
    localStorage.setItem(
      "mathsprint_assignments",
      JSON.stringify(updated)
    );
  }

  function createClass() {
    const code = Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase();

    setClassCode(code);
    localStorage.setItem("mathsprint_class_code", code);
  }

  function joinClass() {
    const savedCode = localStorage.getItem("mathsprint_class_code");

    if (
      classCode.trim().toUpperCase() === savedCode &&
      savedCode
    ) {
      setJoined(true);
    } else {
      alert("That class code is incorrect.");
    }
  }

  function addAssignment() {
    if (!newAssignment.trim()) return;

    const updated = [
      ...assignments,
      {
        id: Date.now(),
        title: newAssignment.trim(),
        completed: false,
      },
    ];

    saveAssignments(updated);
    setNewAssignment("");
  }

  function completeAssignment(id) {
    const updated = assignments.map((assignment) =>
      assignment.id === id
        ? { ...assignment, completed: true }
        : assignment
    );

    saveAssignments(updated);
  }

  return (
    <div className="classroom">
      <h1>🏫 MathSprint Classroom</h1>

      <button
        onClick={() => {
          setRole(role === "teacher" ? "student" : "teacher");
          setJoined(false);
        }}
      >
        Switch to {role === "teacher" ? "Student" : "Teacher"}
      </button>

      <h2>
        {role === "teacher"
          ? "👩‍🏫 Teacher Dashboard"
          : "🎓 Student Dashboard"}
      </h2>

      <input
        type="text"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      {role === "teacher" ? (
        <>
          <h3>Your Classroom</h3>

          <button onClick={createClass}>
            Generate Class Code
          </button>

          {classCode && (
            <h2 className="code">{classCode}</h2>
          )}

          <h3>Create Assignment</h3>

          <input
            type="text"
            placeholder="Assignment name"
            value={newAssignment}
            onChange={(e) => setNewAssignment(e.target.value)}
          />

          <button onClick={addAssignment}>
            Add Assignment
          </button>

          <h3>Assignments</h3>

          {assignments.length === 0 && (
            <p>No assignments created yet.</p>
          )}

          {assignments.map((assignment) => (
            <div className="assignment" key={assignment.id}>
              <span>{assignment.title}</span>
              <span>
                {assignment.completed ? "✅ Completed" : "Assigned"}
              </span>
            </div>
          ))}
        </>
      ) : (
        <>
          <h3>Join a Classroom</h3>

          <input
            type="text"
            placeholder="Enter class code"
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
          />

          <button onClick={joinClass}>Join Class</button>

          {joined && (
            <>
              <h3>📚 Your Assignments</h3>

              {assignments.length === 0 && (
                <p>No assignments yet.</p>
              )}

              {assignments.map((assignment) => (
                <div className="assignment" key={assignment.id}>
                  <span>{assignment.title}</span>

                  {assignment.completed ? (
                    <span>✅ Done</span>
                  ) : (
                    <button
                      onClick={() => completeAssignment(assignment.id)}
                    >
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