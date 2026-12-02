import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Message from "../components/Message.jsx";

export default function Login() {
  const { staff, checking, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const goTo = location.state?.from || "/kitchen";
  if (!checking && staff) return <Navigate to={goTo} replace />;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.email.trim() || !form.password) return setError("Please enter your email and password.");
    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(goTo, { replace: true });
    } catch (err) {
      setError(err.message); // e.g. "Invalid credentials"
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container narrow">
      <div className="card auth-card">
        <p className="eyebrow">Staff only</p>
        <h1 className="card-title">Kitchen login</h1>
        {location.state?.message && !error && <Message type="success" text={location.state.message} />}
        <Message type="error" text={error} />
        <form className="form" onSubmit={handleSubmit} noValidate>
          <fieldset>
            <label className="field">
              <span>Email</span>
              <input type="email" name="email" autoComplete="username" value={form.email} onChange={handleChange} />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" name="password" autoComplete="current-password" value={form.password} onChange={handleChange} />
            </label>
            <button className="btn btn-lg full" type="submit" disabled={submitting}>
              {submitting ? "Logging in..." : "Log in"}
            </button>
          </fieldset>
        </form>
        <p className="muted auth-foot">
          New kitchen staff? <Link to="/register" className="btn-text">Create a staff account</Link>
        </p>
      </div>
    </div>
  );
}
