import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { registerStaff } from "../api.js";
import { useAuth } from "../auth.jsx";
import Message from "../components/Message.jsx";

const emptyForm = { name: "", email: "", password: "", confirm: "", registrationCode: "" };

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = "Please enter a valid email address.";
  if (form.password.length < 8) errors.password = "Password must be at least 8 characters.";
  if (form.confirm !== form.password) errors.confirm = "The two passwords do not match.";
  return errors;
}

export default function Register() {
  const { staff, checking, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!checking && staff && !submitting) return <Navigate to="/kitchen" replace />;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const details = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      if (form.registrationCode.trim()) details.registrationCode = form.registrationCode.trim();
      await registerStaff(details);
      await login(details.email, details.password); // log straight in after registering
      navigate("/kitchen", { replace: true });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="container narrow">
      <div className="card auth-card">
        <p className="eyebrow">Staff only</p>
        <h1 className="card-title">Create a staff account</h1>
        <Message type="error" text={error} />
        <form className="form" onSubmit={handleSubmit} noValidate>
          <fieldset>
            <label className="field">
              <span>Name</span>
              <input name="name" autoComplete="name" value={form.name} onChange={handleChange} aria-invalid={!!errors.name} />
              {errors.name && <small className="field-error">{errors.name}</small>}
            </label>
            <label className="field">
              <span>Email</span>
              <input type="email" name="email" autoComplete="username" value={form.email} onChange={handleChange} aria-invalid={!!errors.email} />
              {errors.email && <small className="field-error">{errors.email}</small>}
            </label>
            <div className="two-col">
              <label className="field">
                <span>Password</span>
                <input type="password" name="password" autoComplete="new-password" value={form.password} onChange={handleChange} aria-invalid={!!errors.password} />
                {errors.password && <small className="field-error">{errors.password}</small>}
              </label>
              <label className="field">
                <span>Confirm password</span>
                <input type="password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={handleChange} aria-invalid={!!errors.confirm} />
                {errors.confirm && <small className="field-error">{errors.confirm}</small>}
              </label>
            </div>
            <label className="field">
              <span>Staff registration code (only if your manager gave you one)</span>
              <input name="registrationCode" autoComplete="off" value={form.registrationCode} onChange={handleChange} />
            </label>
            <button className="btn btn-lg full" type="submit" disabled={submitting}>
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </fieldset>
        </form>
        <p className="muted auth-foot">
          Already have an account? <Link to="/login" className="btn-text">Log in</Link>
        </p>
      </div>
    </div>
  );
}
