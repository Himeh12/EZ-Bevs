import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function calculateAge(dob) {
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    date_of_birth: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Client-side age check (server also validates)
    if (form.date_of_birth) {
      const age = calculateAge(form.date_of_birth);
      if (age < 21) {
        setError('You must be 21 or older to use EZ-Bevs.');
        return;
      }
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await authAPI.register(form);
      const { token, user } = res.data;
      login(token, user);
      navigate('/verify-age');
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', padding: '0.75rem', border: '1px solid #d1d5db',
    borderRadius: '8px', fontSize: '1rem', boxSizing: 'border-box', marginTop: '0.25rem',
  };
  const labelStyle = { display: 'block', fontWeight: 600, marginBottom: '0', marginTop: '1rem', fontSize: '0.9rem' };

  return (
    <div style={{ minHeight: '100vh', background: '#f8f9fa', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{ background: '#fff', borderRadius: '16px', padding: '2.5rem', width: '100%', maxWidth: '460px', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link to="/" style={{ fontWeight: 900, fontSize: '1.5rem', color: '#e76f51', textDecoration: 'none' }}>EZ-Bevs</Link>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0.5rem 0 0', color: '#1a1a2e' }}>Create Your Account</h1>
        </div>

        {/* Age disclaimer */}
        <div style={{ background: '#fff5f0', border: '1px solid #f4a261', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.5rem', fontSize: '0.875rem', color: '#9a3412' }}>
          <strong>You must be 21 or older.</strong> Age verification is required before using any deals. We verify your identity to comply with alcohol service laws.
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <div>
              <label style={labelStyle} htmlFor="first_name">First Name</label>
              <input
                id="first_name"
                name="first_name"
                type="text"
                required
                autoComplete="given-name"
                value={form.first_name}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle} htmlFor="last_name">Last Name</label>
              <input
                id="last_name"
                name="last_name"
                type="text"
                required
                autoComplete="family-name"
                value={form.last_name}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
          </div>

          <label style={labelStyle} htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            style={inputStyle}
          />

          <label style={labelStyle} htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={handleChange}
            style={inputStyle}
          />

          <label style={labelStyle} htmlFor="date_of_birth">Date of Birth</label>
          <input
            id="date_of_birth"
            name="date_of_birth"
            type="date"
            required
            autoComplete="bday"
            value={form.date_of_birth}
            onChange={handleChange}
            style={inputStyle}
            max={new Date().toISOString().split('T')[0]}
          />
          <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.25rem' }}>
            Must be 21 or older (21+ required by law)
          </p>

          {error && (
            <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', color: '#991b1b', fontSize: '0.9rem', marginTop: '1rem' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', marginTop: '1.5rem', padding: '0.85rem',
              background: loading ? '#9ca3af' : '#e76f51', color: '#fff',
              border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '1rem',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', color: '#6b7280', fontSize: '0.9rem' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#e76f51', fontWeight: 700 }}>Log In</Link>
        </p>

        <p style={{ textAlign: 'center', fontSize: '0.75rem', color: '#9ca3af', marginTop: '1rem' }}>
          By creating an account, you agree to our Terms of Service and Privacy Policy.
          Subscriptions auto-renew. Cancel anytime.
        </p>
      </div>
    </div>
  );
}
