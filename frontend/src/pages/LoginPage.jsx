import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, ArrowRight, CheckCircle2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@pcs-lic.com', password: 'Admin@123' },
  { role: 'Cashier', email: 'cashier@pcs-lic.com', password: 'Cashier@123' },
  { role: 'Agent', email: 'agent@pcs-lic.com', password: 'Agent@123' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@pcs-lic.com');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name} (${user.role})!`);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={28} />
            </div>
            <div>
              <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-0.02em' }}>ShieldLife PCS</div>
              <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 600 }}>Task ID: WD-LIC-003 • Insurance & Finance</div>
            </div>
          </div>

          <h1>Enterprise Premium Collection & Reconciliation</h1>
          <p>
            Streamline policy holder management, daily premium collections, grace-period reminders, instant official receipts, and bank statement reconciliation in one secure platform.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <CheckCircle2 size={18} /> Role-based access control for Admin, Cashier & Agent
            </div>
            <div className="auth-feature">
              <CheckCircle2 size={18} /> Single & bulk premium entry with printable PDF receipts
            </div>
            <div className="auth-feature">
              <CheckCircle2 size={18} /> Automated grace period tracking & simulated reminders
            </div>
            <div className="auth-feature">
              <CheckCircle2 size={18} /> Bank reconciliation, discrepancy audit & analytics charts
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, opacity: 0.8 }}>
          © {new Date().getFullYear()} ShieldLife Premium Collection System • WD-LIC-003
        </div>
      </div>

      <div className="auth-form-panel" style={{ position: 'relative' }}>
        <button
          className="icon-btn"
          onClick={toggleDarkMode}
          style={{ position: 'absolute', top: 20, right: 20 }}
          aria-label="Toggle dark mode"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 23, fontWeight: 800, letterSpacing: '-0.02em' }}>
              Sign in to your account
            </h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
              Access the ShieldLife Premium Collection System
            </p>
          </div>

          {error && <div className="alert-box alert-error">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 15 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} />
                <input
                  id="login-email"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@pcs-lic.com"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  id="login-password"
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight size={16} />
            </button>
          </form>

          <div className="demo-logins-box">
            <div className="demo-logins-title">Quick Demo Logins</div>
            <div className="demo-btn-row">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  className={`btn btn-sm ${email === acc.email ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => fillDemo(acc)}
                >
                  {acc.role}
                </button>
              ))}
            </div>
            <div className="cell-secondary" style={{ marginTop: 8, fontSize: 11.5 }}>
              Selected: <strong className="mono">{email}</strong> / <strong className="mono">{password}</strong>
            </div>
          </div>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginTop: 18, marginBottom: 0 }}>
            New staff member?{' '}
            <Link to="/register" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
