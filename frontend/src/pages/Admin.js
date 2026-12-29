import React, { useEffect, useState } from "react";
import { createQuiz, deleteQuiz, fetchQuizzes } from "../services/api";

const emptyQuestion = () => ({
  text: "",
  options: ["", "", "", ""],
  correctIndex: 0,
});

export default function Admin() {
  const [adminKey, setAdminKey] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [quizzes, setQuizzes] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function loadQuizzes() {
    fetchQuizzes()
      .then(setQuizzes)
      .catch(() => setError("Failed to load quizzes."));
  }

  useEffect(() => {
    loadQuizzes();
  }, []);

  function updateQuestion(idx, field, value) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, [field]: value } : q))
    );
  }

  function updateOption(qIdx, optIdx, value) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const options = [...q.options];
        options[optIdx] = value;
        return { ...q, options };
      })
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      const cleaned = questions.map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean),
        correctIndex: Number(q.correctIndex),
      }));
      await createQuiz({ title, category, description, questions: cleaned }, adminKey);
      setMessage("Quiz created successfully!");
      setTitle("");
      setDescription("");
      setQuestions([emptyQuestion()]);
      loadQuizzes();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create quiz.");
    }
  }

  async function handleDelete(id) {
    setMessage("");
    setError("");
    try {
      await deleteQuiz(id, adminKey);
      setMessage("Quiz deleted.");
      loadQuizzes();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete quiz.");
    }
  }

  return (
    <section>
      <h1>Admin Panel</h1>
      <p className="muted">Enter your server ADMIN_KEY to create or delete quizzes.</p>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <label className="label" htmlFor="adminKey">Admin Key</label>
        <input
          id="adminKey"
          className="input"
          type="password"
          placeholder="Enter ADMIN_KEY"
          value={adminKey}
          onChange={(e) => setAdminKey(e.target.value)}
        />
      </div>

      <form onSubmit={handleCreate} className="quiz-form">
        <div className="card">
          <h2>Create a Quiz</h2>
          <label className="label">Title</label>
          <input
            className="input"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <label className="label">Category</label>
          <input
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <label className="label">Description</label>
          <input
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {questions.map((q, qIdx) => (
          <div key={qIdx} className="card">
            <h3>Question {qIdx + 1}</h3>
            <input
              className="input"
              required
              placeholder="Question text"
              value={q.text}
              onChange={(e) => updateQuestion(qIdx, "text", e.target.value)}
            />
            {q.options.map((opt, optIdx) => (
              <input
                key={optIdx}
                className="input"
                placeholder={`Option ${optIdx + 1}`}
                required={optIdx < 2}
                value={opt}
                onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
              />
            ))}
            <label className="label">Correct Option Index (0–3)</label>
            <input
              className="input"
              type="number"
              min="0"
              max="3"
              value={q.correctIndex}
              onChange={(e) => updateQuestion(qIdx, "correctIndex", e.target.value)}
            />
          </div>
        ))}

        <div className="actions-row">
          <button
            type="button"
            className="btn secondary"
            onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
          >
            + Add Question
          </button>
          <button type="submit" className="btn">Create Quiz</button>
        </div>
      </form>

      <div className="card" style={{ marginTop: "1.5rem" }}>
        <h2>Existing Quizzes</h2>
        {quizzes.length === 0 ? (
          <p className="muted">No quizzes found.</p>
        ) : (
          <ul className="admin-list">
            {quizzes.map((quiz) => (
              <li key={quiz._id} className="admin-list-item">
                <span>
                  <strong>{quiz.title}</strong> ({quiz.questionCount} questions)
                </span>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => handleDelete(quiz._id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
