import { useState } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./Auth.css";

export default function Register({ onLogin, onRegister }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setSubmitting(true);
    Promise.resolve(onRegister({
      name: String(form.get("new-username") || "").trim(),
      email: String(form.get("new-email") || "").trim(),
      password: String(form.get("new-password") || ""),
    }))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setSubmitting(false));
  }

  return (
    <div className="app-layout">
      <Sidebar active="Join Swapora" />
      <main className="auth-page">
        <section className="auth-card" id="signup">
          <p className="auth-eyebrow">Join the community</p>
          <h1>Create your account</h1>
          <p className="auth-description">A better home for good things starts here.</p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="signup-username">Username</label>
            <input
              type="text"
              id="signup-username"
              name="new-username"
              autoComplete="username"
              required
            />

            <label htmlFor="signup-email">Email</label>
            <input
              type="email"
              id="signup-email"
              name="new-email"
              autoComplete="email"
              required
            />

            <label htmlFor="signup-password">Password</label>
            <input
              type="password"
              id="signup-password"
              name="new-password"
              autoComplete="new-password"
              minLength="8"
              required
            />

            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" disabled={submitting}>
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account?{" "}
            <Link to="/sign-in" onClick={(event) => { event.preventDefault(); onLogin(); }}>
              Log in
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
