import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchQuizzes } from "../services/api";

export default function Home() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchQuizzes()
      .then((data) => setQuizzes(data))
      .catch(() => setError("Could not load quizzes. Check that the backend API is running."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="muted">Loading quizzes...</p>;
  if (error) return <div className="alert error">{error}</div>;

  return (
    <section>
      <div className="hero">
        <h1>Available Quizzes</h1>
        <p className="muted">Pick a topic below and test your knowledge.</p>
      </div>

      {quizzes.length === 0 ? (
        <div className="card">
          <p>No quizzes yet. Add one from the <Link to="/admin">Admin</Link> page.</p>
        </div>
      ) : (
        <div className="grid">
          {quizzes.map((quiz) => (
            <article key={quiz._id} className="card quiz-card">
              <span className="badge">{quiz.category}</span>
              <h2>{quiz.title}</h2>
              <p className="muted">{quiz.description || "Test your skills."}</p>
              <div className="quiz-card-footer">
                <span className="muted">
                  {quiz.questionCount} {quiz.questionCount === 1 ? "question" : "questions"}
                </span>
                <Link to={`/quiz/${quiz._id}`} className="btn">
                  Start Quiz
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
