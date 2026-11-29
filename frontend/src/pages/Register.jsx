import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errMsg } from "../api";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Prevents the "already signed in" redirect from racing the onboarding redirect
  const justRegistered = useRef(false);

  if (user && !justRegistered.current) return <Navigate to={`/${user.role}`} replace />;

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    justRegistered.current = true;

    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      navigate("/patient/profile", { replace: true, state: { welcome: true } });
    } catch (err) {
      justRegistered.current = false;
      setError(errMsg(err, "Registration failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page single">
      <section className="auth-panel">
        <div className="auth-card wide">
          <div className="auth-brand dark">
            <div className="brand-mark">
              <HeartPulse size={24} />
            </div>
            <div>
              <h2>CarePoint</h2>
              <span>Hospital Management System</span>
            </div>
          </div>

          <span className="eyebrow">PATIENT REGISTRATION</span>
          <h1>Create your account</h1>
          <p className="auth-sub">Book appointments and access your records online.</p>

          <form onSubmit={submit} noValidate>
            <label className="field">
              <span className="field-label">Full name *</span>
              <input value={form.full_name} onChange={set("full_name")} autoComplete="name" />
            </label>

            <div className="form-row">
              <label className="field">
                <span className="field-label">Email *</span>
                <input type="email" value={form.email} onChange={set("email")} autoComplete="email" />
              </label>

              <label className="field">
                <span className="field-label">Phone</span>
                <input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
              </label>
            </div>

            <div className="form-row">
              <label className="field">
                <span className="field-label">Password *</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={set("password")}
                  autoComplete="new-password"
                />
                <small>At least 8 characters</small>
              </label>

              <label className="field">
                <span className="field-label">Confirm password *</span>
                <input
                  type="password"
                  value={form.confirm}
                  onChange={set("confirm")}
                  autoComplete="new-password"
                />
              </label>
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
