import { Link } from "react-router-dom";
import "./Auth.css";

export default function Register({ onLogin, onRegister }) {
  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onRegister(form.get("new-username").trim() || "seller");
  }

  return (
    <main className="auth-page">
      <Link className="auth-brand" to="/">Swapora.</Link>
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

          <label htmlFor="signup-password">Password</label>
          <input
            type="password"
            id="signup-password"
            name="new-password"
            autoComplete="new-password"
            minLength="8"
            required
          />

          <button type="submit">Create account</button>
        </form>

        <p className="auth-switch">
          Already have an account?{" "}
          <Link to="/sign-in" onClick={(event) => { event.preventDefault(); onLogin(); }}>
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
}
