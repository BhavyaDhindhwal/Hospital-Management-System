import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, HeartPulse, Lock, Mail, ShieldCheck, Stethoscope, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errMsg } from "../api";

const ROLES = [
  { value: "admin", label: "Administrator", icon: ShieldCheck },
  { value: "doctor", label: "Doctor", icon: Stethoscope },
  { value: "patient", label: "Patient", icon: User },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user) return <Navigate to={`/${user.role}`} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setBusy(true);

    try {
      const loggedIn = await login(email.trim(), password, role);
      navigate(`/${loggedIn.role}`, { replace: true });
    } catch (err) {
      setError(errMsg(err, "Login failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="auth-brand">
          <div className="brand-mark light">
            <HeartPulse size={26} />
          </div>
          <div>
            <h2>CarePoint</h2>
            <span>Hospital Management System</span>
          </div>
        </div>

        <div className="auth-hero-copy">
          <span className="hero-pill">SMART HEALTHCARE MANAGEMENT</span>
          <h1>
            Healthcare
            <br />
            made <em>simpler.</em>
          </h1>
          <p>
            One connected place for patients, doctors and hospital administrators — appointments,
            records, prescriptions and billing.
          </p>

          <ul className="hero-points">
            <li>Secure patient records</li>
            <li>Effortless appointment booking</li>
            <li>Transparent billing and payments</li>
          </ul>
        </div>

        <div className="auth-hero-foot">© {new Date().getFullYear()} CarePoint HMS</div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">WELCOME BACK</span>
          <h1>Sign in to your account</h1>
          <p className="auth-sub">Choose your portal and enter your credentials.</p>

          <div className="role-grid" role="radiogroup" aria-label="Portal">
            {ROLES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={role === value}
                className={role === value ? "role-btn active" : "role-btn"}
                onClick={() => {
                  setRole(value);
                  setError("");
                }}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} noValidate>
            <label className="field">
              <span className="field-label">Email address</span>
              <div className="input-icon">
                <Mail size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.com"
                  autoComplete="email"
                />
              </div>
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <div className="input-icon">
                <Lock size={18} />
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow((v) => !v)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {role === "patient" ? (
            <p className="auth-switch">
              New patient? <Link to="/register">Create an account</Link>
            </p>
          ) : (
            <p className="auth-switch muted">
              Staff accounts are created by the hospital administrator.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
