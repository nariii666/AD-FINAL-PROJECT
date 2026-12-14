import { useState } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./Auth.css";

export default function Login({ onRegister, onLogin }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setSubmitting(true);
    Promise.resolve(onLogin({
      email: String(form.get("email") || "").trim(),
      password: String(form.get("password") || ""),
    }))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setSubmitting(false));
  }

  return (
    <div className="app-layout">
      <Sidebar active="Sign in" />
      <main className="auth-page">
        <section className="auth-card" id="login">
          <p className="auth-eyebrow">Welcome back</p>
          <h1>Log in to Swapora</h1>
          <p className="auth-description">Find your next good thing in the community.</p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email</label>
            <input type="email" id="login-email" name="email" autoComplete="email" required />

            <label htmlFor="login-password">Password</label>
            <input type="password" id="login-password" name="password" autoComplete="current-password" required />

            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" disabled={submitting}>
              {submitting ? "Logging in..." : "Log in"}
            </button>
          </form>

          <p className="auth-switch">
            Don’t have an account?{" "}
            <Link to="/join" onClick={(event) => { event.preventDefault(); onRegister(); }}>
              Sign up
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
