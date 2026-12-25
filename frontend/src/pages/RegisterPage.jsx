import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, User, Mail, Lock, Phone, Building2, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'Agent',
    phone: '',
    branch: 'Mumbai Central Branch (042)',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        phone: form.phone,
        branch: form.branch,
      });
      showToast(`Account created for ${user.name} (${user.role})`);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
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
              <div style={{ fontSize: 19, fontWeight: 800 }}>ShieldLife PCS</div>
              <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 600 }}>Task ID: WD-LIC-003</div>
            </div>
          </div>

          <h1>Create Your Staff Workspace Account</h1>
          <p>
            Select your operational role (Admin, Cashier, or Agent). Role permissions are strictly enforced across all REST API endpoints.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature"><strong>Admin:</strong> Full system access, void/refund, CRUD & reconciliation</div>
            <div className="auth-feature"><strong>Cashier:</strong> Collect single/bulk payments, receipts & bank recon</div>
            <div className="auth-feature"><strong>Agent:</strong> Manage assigned policyholders, reminders & own reports</div>
          </div>
        </div>
        <div style={{ fontSize: 12, opacity: 0.8 }}>
          © {new Date().getFullYear()} ShieldLife Premium Collection System
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card" style={{ maxWidth: 480 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800 }}>Register Account</h2>
          <p style={{ margin: '0 0 20px', color: 'var(--text-muted)', fontSize: 13.5 }}>
            Fill in your details to join ShieldLife PCS
          </p>

          {error && <div className="alert-box alert-error">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 13 }}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <div className="input-with-icon">
                <User size={16} />
                <input className="form-control" name="name" value={form.name} onChange={handleChange} placeholder="e.g., Priya Deshmukh" required />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Email Address *</label>
                <div className="input-with-icon">
                  <Mail size={16} />
                  <input className="form-control" type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@pcs-lic.com" required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Role *</label>
                <select className="form-control" name="role" value={form.role} onChange={handleChange}>
                  <option value="Agent">Agent</option>
                  <option value="Cashier">Cashier</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <div className="input-with-icon">
                  <Phone size={16} />
                  <input className="form-control" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 98..." />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Branch</label>
                <div className="input-with-icon">
                  <Building2 size={16} />
                  <input className="form-control" name="branch" value={form.branch} onChange={handleChange} />
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Password *</label>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input className="form-control" type="password" name="password" value={form.password} onChange={handleChange} placeholder="Min 6 chars" required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password *</label>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input className="form-control" type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="Repeat password" required />
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 11, marginTop: 6 }} disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create Account'} <ArrowRight size={16} />
            </button>
          </form>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginTop: 18, marginBottom: 0 }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
