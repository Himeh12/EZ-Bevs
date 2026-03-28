/**
 * AGE VERIFICATION PAGE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * This page handles the age/identity verification step after registration.
 * It must be completed before the user can access deals.
 *
 * ─── Real Implementation Options ────────────────────────────────────────────
 *
 * OPTION 1: STRIPE IDENTITY (Recommended for getting started)
 *   Cost: ~$1.50 per verification
 *   How: Create a VerificationSession server-side → get session.url → redirect user.
 *   Stripe hosts the ID capture + selfie flow.
 *   Steps:
 *     1. Add endpoint: POST /api/auth/create-verification-session
 *        → stripe.identity.verificationSessions.create({ type: 'document', ... })
 *        → return { url: session.url }
 *     2. Frontend: redirect to session.url (Stripe hosts the UI)
 *     3. Stripe webhook (identity.verification_session.verified) calls your backend
 *     4. Backend marks user.age_verified = true
 *     5. User redirected back to /verify-age?success=true
 *   Docs: https://stripe.com/docs/identity
 *
 * OPTION 2: PERSONA (Best for enterprise / customization)
 *   Cost: Enterprise (contact sales@withpersona.com)
 *   How: Embed Persona's React SDK in this component.
 *   Steps:
 *     1. npm install @persona-kyc/persona
 *     2. import Persona from '@persona-kyc/persona'
 *     3. <Persona templateId="..." onComplete={handleComplete} />
 *     4. Persona sends webhook → backend marks age_verified = true
 *   Docs: https://docs.withpersona.com/docs/quickstart-embeddable-flow
 *
 * OPTION 3: JUMIO (Enterprise, strong compliance)
 *   Cost: Enterprise
 *   How: Redirect to Jumio hosted verification URL obtained from their API.
 *   Docs: https://jumio.com/developers
 *
 * OPTION 4: MOCK (Development only - CURRENT IMPLEMENTATION)
 *   Calls /api/auth/verify-age with mock_result='passed'
 *   DO NOT ship this to production.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AgeVerification() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mockFile, setMockFile] = useState(null);

  // Already verified: redirect to subscribe
  useEffect(() => {
    if (user?.age_verified) {
      navigate('/subscribe');
    }
  }, [user, navigate]);

  /**
   * MOCK VERIFICATION HANDLER
   * In production, replace this with real provider integration.
   */
  const handleMockVerify = async () => {
    setLoading(true);
    setError('');

    try {
      await authAPI.verifyAge({ mock_result: 'passed' });
      await refreshUser();
      navigate('/subscribe');
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8f9fa', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{ background: '#fff', borderRadius: '16px', padding: '2.5rem', width: '100%', maxWidth: '500px', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link to="/" style={{ fontWeight: 900, fontSize: '1.5rem', color: '#e76f51', textDecoration: 'none' }}>EZ-Bevs</Link>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0.5rem 0 0', color: '#1a1a2e' }}>Age Verification</h1>
          <p style={{ color: '#6b7280', marginTop: '0.5rem' }}>Required by law before accessing alcohol deals</p>
        </div>

        {/* Why we verify */}
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem', color: '#1d4ed8' }}>Why We Verify Your Age</h3>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#1e40af' }}>
            Federal law requires all users of alcohol-related services to be 21 or older. We use
            identity verification to confirm your age — your information is encrypted and never sold.
          </p>
        </div>

        {/* Dev mode notice */}
        <div style={{ background: '#fef9c3', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.5rem', fontSize: '0.8rem', color: '#92400e' }}>
          <strong>Development Mode:</strong> Real ID verification is not configured.
          This mock flow is for development only. See <code>AgeVerification.jsx</code> for
          production integration options (Stripe Identity, Persona, Jumio).
        </div>

        {/* Mock upload form */}
        <div style={{ border: '2px dashed #d1d5db', borderRadius: '12px', padding: '2rem', textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>&#x1F4CB;</div>
          <h3 style={{ margin: '0 0 0.5rem' }}>Upload Government-Issued ID</h3>
          <p style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Driver's license, state ID, or passport. Must show full name and date of birth.
          </p>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => setMockFile(e.target.files[0])}
            style={{ marginBottom: '1rem' }}
          />
          {mockFile && (
            <p style={{ color: '#16a34a', fontSize: '0.9rem', marginTop: '0.5rem' }}>
              Selected: {mockFile.name}
            </p>
          )}
        </div>

        {error && (
          <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', color: '#991b1b', fontSize: '0.9rem', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <button
          onClick={handleMockVerify}
          disabled={loading}
          style={{
            width: '100%', padding: '0.85rem',
            background: loading ? '#9ca3af' : '#e76f51', color: '#fff',
            border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '1rem',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Verifying...' : 'Verify My Age (Mock)'}
        </button>

        <p style={{ textAlign: 'center', fontSize: '0.8rem', color: '#9ca3af', marginTop: '1.5rem' }}>
          Your ID information is processed securely and never stored on our servers.
          We use industry-standard encryption. See our{' '}
          <Link to="/privacy" style={{ color: '#6b7280' }}>Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
