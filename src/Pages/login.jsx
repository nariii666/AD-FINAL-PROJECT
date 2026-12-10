import { Link } from "react-router-dom";
import "./Auth.css";

export default function Login({ onRegister, onLogin }) {
  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onLogin(form.get("username").trim() || "seller");
  }

  return (
    <main className="auth-page">
      <Link className="auth-brand" to="/">Swapora.</Link>
      <section className="auth-card" id="login">
        <p className="auth-eyebrow">Welcome back</p>
        <h1>Log in to Swapora</h1>
        <p className="auth-description">Find your next good thing in the community.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="login-username">Username</label>
          <input type="text" id="login-username" name="username" autoComplete="username" required />

          <label htmlFor="login-password">Password</label>
          <input type="password" id="login-password" name="password" autoComplete="current-password" required />

          <button type="submit">Log in</button>
        </form>

        <p className="auth-switch">
          Don’t have an account?{" "}
          <Link to="/join" onClick={(event) => { event.preventDefault(); onRegister(); }}>
            Sign up
          </Link>
        </p>
      </section>
    </main>
  );
}
