import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { fetchQuiz, submitQuiz } from "../services/api";

export default function QuizPlay() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [playerName, setPlayerName] = useState("");
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchQuiz(id)
      .then((data) => {
        setQuiz(data);
        setAnswers(new Array(data.questions.length).fill(-1));
      })
      .catch(() => setError("Quiz not found or failed to load."))
      .finally(() => setLoading(false));
  }, [id]);

  function selectOption(questionIndex, optionIndex) {
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIndex] = optionIndex;
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await submitQuiz(id, { playerName, answers });
      navigate("/result", { state: { result } });
    } catch {
      setError("Failed to submit quiz. Please try again.");
      setSubmitting(false);
    }
  }

  if (loading) return <p className="muted">Loading quiz...</p>;
  if (error && !quiz) {
    return (
      <div className="card">
        <div className="alert error">{error}</div>
        <Link to="/" className="btn secondary">Back to Quizzes</Link>
      </div>
    );
  }

  return (
    <section>
      <Link to="/" className="back-link">&larr; Back to Quizzes</Link>
      <h1>{quiz.title}</h1>
      <p className="muted">{quiz.description}</p>

      {error && <div className="alert error">{error}</div>}

      <form onSubmit={handleSubmit} className="quiz-form">
        <div className="card">
          <label className="label" htmlFor="playerName">Your Name (optional)</label>
          <input
            id="playerName"
            className="input"
            type="text"
            placeholder="Enter your name"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
          />
        </div>

        {quiz.questions.map((q, qIdx) => (
          <div key={q._id || qIdx} className="card">
            <h3>
              {qIdx + 1}. {q.text}
            </h3>
            <div className="options">
              {q.options.map((opt, optIdx) => (
                <label
                  key={optIdx}
                  className={`option ${answers[qIdx] === optIdx ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name={`question-${qIdx}`}
                    checked={answers[qIdx] === optIdx}
                    onChange={() => selectOption(qIdx, optIdx)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Submitting..." : "Submit Quiz"}
        </button>
      </form>
    </section>
  );
}
