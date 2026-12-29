import React from "react";
import { Link, useLocation } from "react-router-dom";

export default function Result() {
  const { state } = useLocation();
  const result = state?.result;

  if (!result) {
    return (
      <div className="card">
        <h2>No result to show</h2>
        <p className="muted">Take a quiz to see your score here.</p>
        <Link to="/" className="btn">Browse Quizzes</Link>
      </div>
    );
  }

  return (
    <section>
      <div className="card score-card">
        <span className="badge">{result.quizTitle}</span>
        <h1>
          {result.score} / {result.total} ({result.percentage}%)
        </h1>
        <p className="muted">Well done, {result.playerName}!</p>
        <Link to="/" className="btn">Back to Quizzes</Link>
      </div>

      <h2>Answer Review</h2>
      <div className="quiz-form">
        {result.results.map((item, idx) => (
          <div key={item.questionId || idx} className="card">
            <h3>
              {idx + 1}. {item.text}{" "}
              <span className={item.isCorrect ? "tag-correct" : "tag-wrong"}>
                {item.isCorrect ? "Correct" : "Incorrect"}
              </span>
            </h3>
            <p className="muted">
              Your answer:{" "}
              <strong>
                {item.selectedIndex >= 0
                  ? item.options[item.selectedIndex]
                  : "Not answered"}
              </strong>
            </p>
            {!item.isCorrect && (
              <p className="tag-correct-text">
                Correct answer: <strong>{item.options[item.correctIndex]}</strong>
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
