import React from "react";
import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          Online Quiz App
        </Link>
        <nav className="nav-links">
          <Link to="/">Quizzes</Link>
          <Link to="/admin">Admin</Link>
        </nav>
      </div>
    </header>
  );
}
