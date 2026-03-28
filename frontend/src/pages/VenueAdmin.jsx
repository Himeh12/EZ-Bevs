import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { redemptionsAPI } from '../services/api.js';

export default function VenueAdmin() {
  const [tokenInput, setTokenInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState(null);
  const [validateError, setValidateError] = useState('');

  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState(null);
  const [redeemError, setRedeemError] = useState('');

  const [todayRedemptions, setTodayRedemptions] = useState([]);
  const [loadingToday, setLoadingToday] = useState(false);

  // Fetch today's redemptions (using history endpoint; filter today client-side for now)
  const fetchTodayRedemptions = () => {
    setLoadingToday(true);
    redemptionsAPI.history({ limit: 50 })
      .then((res) => {
        const today = new Date().toDateString();
        const todayOnly = (res.data.redemptions || []).filter(
          (r) => r.status === 'redeemed' && new Date(r.redeemed_at).toDateString() === today
        );
        setTodayRedemptions(todayOnly);
      })
      .catch(() => {})
      .finally(() => setLoadingToday(false));
  };

  useEffect(() => { fetchTodayRedemptions(); }, []);

  const handleValidate = async (e) => {
    e.preventDefault();
    const token = tokenInput.trim();
    if (!token) return;

    setValidating(true);
    setValidation(null);
    setValidateError('');
    setRedeemResult(null);
    setRedeemError('');

    try {
      const res = await redemptionsAPI.validate(token);
      setValidation(res.data);
    } catch (err) {
      const msg = err.response?.data?.error || 'Validation failed.';
      setValidateError(msg);
    } finally {
      setValidating(false);
    }
  };

  const handleRedeem = async () => {
    if (!tokenInput.trim()) return;

    setRedeeming(true);
    setRedeemResult(null);
    setRedeemError('');

    try {
      const res = await redemptionsAPI.redeem(tokenInput.trim());
      setRedeemResult(res.data);
      setValidation(null);
      setTokenInput('');
      // Refresh today's list
      setTimeout(fetchTodayRedemptions, 500);
    } catch (err) {
      const msg = err.response?.data?.error || 'Redemption failed.';
      setRedeemError(msg);
    } finally {
      setRedeeming(false);
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      <nav style={{ background: '#1a1a2e', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard" style={{ fontWeight: 900, color: '#f4a261', textDecoration: 'none', fontSize: '1.25rem' }}>EZ-Bevs</Link>
        <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Staff Portal</span>
      </nav>

      <div style={{ maxWidth: '700px', margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1a1a2e', marginBottom: '0.25rem' }}>Staff Redemption Portal</h1>
        <p style={{ color: '#6b7280', marginBottom: '2rem' }}>Validate and redeem customer BOGO QR codes</p>

        {/* Scanner input */}
        <div style={{ background: '#fff', borderRadius: '16px', padding: '2rem', border: '1px solid #e9ecef', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '2rem' }}>
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.1rem', fontWeight: 700 }}>Scan or Enter QR Token</h2>

          <form onSubmit={handleValidate}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => {
                  setTokenInput(e.target.value);
                  setValidation(null);
                  setValidateError('');
                  setRedeemResult(null);
                  setRedeemError('');
                }}
                placeholder="Scan QR code or enter token manually..."
                autoFocus
                style={{ flex: 1, padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.95rem' }}
              />
              <button
                type="submit"
                disabled={validating || !tokenInput.trim()}
                style={{
                  background: validating ? '#9ca3af' : '#1a1a2e', color: '#fff', border: 'none',
                  padding: '0.75rem 1.25rem', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
                }}
              >
                {validating ? 'Checking...' : 'Validate'}
              </button>
            </div>
          </form>

          {validateError && (
            <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', color: '#991b1b', marginTop: '1rem' }}>
              {validateError}
            </div>
          )}

          {/* Validation result */}
          {validation && (
            <div style={{
              marginTop: '1.5rem',
              background: validation.valid ? '#f0fdf4' : '#fff5f0',
              border: `2px solid ${validation.valid ? '#86efac' : '#fca5a5'}`,
              borderRadius: '12px', padding: '1.5rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0, color: validation.valid ? '#14532d' : '#991b1b', fontSize: '1.1rem' }}>
                  {validation.valid ? '&#10003; Valid Code' : `&#10007; ${validation.status === 'expired' ? 'Code Expired' : 'Invalid Code'}`}
                </h3>
                <span style={{
                  background: validation.valid ? '#86efac' : '#fca5a5',
                  color: validation.valid ? '#14532d' : '#991b1b',
                  padding: '4px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700,
                }}>
                  {validation.status?.toUpperCase()}
                </span>
              </div>

              {validation.valid && (
                <>
                  {/* Customer info - first name + age verified only (no other PII) */}
                  <div style={{ marginBottom: '1rem' }}>
                    <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>
                      Customer: {validation.customer?.first_name}
                      {' '}
                      {validation.customer?.age_verified
                        ? <span style={{ color: '#16a34a', fontSize: '0.85rem' }}>&#10003; Age Verified</span>
                        : <span style={{ color: '#dc2626', fontSize: '0.85rem' }}>&#x26A0; Age NOT Verified — Check ID!</span>
                      }
                    </p>
                    {!validation.customer?.age_verified && (
                      <p style={{ margin: 0, color: '#dc2626', fontSize: '0.85rem', fontWeight: 700 }}>
                        YOU MUST CHECK THIS CUSTOMER'S ID BEFORE APPLYING THE DISCOUNT.
                      </p>
                    )}
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <p style={{ margin: '0 0 0.25rem', fontSize: '0.9rem' }}><strong>Deal:</strong> {validation.deal?.name}</p>
                    <p style={{ margin: '0 0 0.25rem', fontSize: '0.9rem' }}><strong>Type:</strong> {validation.deal?.deal_type} — {validation.deal?.drink_category}</p>
                    {validation.deal?.description && (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b7280' }}>{validation.deal.description}</p>
                    )}
                  </div>

                  <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: '0 0 1.25rem' }}>
                    Expires: {new Date(validation.expires_at).toLocaleTimeString()}
                  </p>

                  <button
                    onClick={handleRedeem}
                    disabled={redeeming}
                    style={{
                      background: redeeming ? '#9ca3af' : '#e76f51', color: '#fff', border: 'none',
                      padding: '0.85rem 2rem', borderRadius: '8px', fontWeight: 700, fontSize: '1rem',
                      cursor: redeeming ? 'not-allowed' : 'pointer', width: '100%',
                    }}
                  >
                    {redeeming ? 'Marking as Redeemed...' : 'Mark as Redeemed'}
                  </button>
                </>
              )}
            </div>
          )}

          {redeemError && (
            <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', color: '#991b1b', marginTop: '1rem' }}>
              {redeemError}
            </div>
          )}

          {redeemResult && (
            <div style={{ background: '#f0fdf4', border: '2px solid #86efac', borderRadius: '12px', padding: '1.5rem', marginTop: '1rem', textAlign: 'center' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>&#127867;</div>
              <h3 style={{ color: '#14532d', margin: '0 0 0.5rem' }}>Redeemed!</h3>
              <p style={{ color: '#166534', margin: 0 }}>
                {redeemResult.deal_name} for {redeemResult.customer_name}
              </p>
            </div>
          )}
        </div>

        {/* Today's redemptions */}
        <div style={{ background: '#fff', borderRadius: '16px', padding: '2rem', border: '1px solid #e9ecef', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
              Today's Redemptions ({todayRedemptions.length})
            </h2>
            <button
              onClick={fetchTodayRedemptions}
              style={{ background: '#f1f5f9', border: 'none', padding: '0.4rem 0.85rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', color: '#374151' }}
            >
              Refresh
            </button>
          </div>

          {loadingToday ? (
            <p style={{ color: '#6b7280', fontSize: '0.9rem' }}>Loading...</p>
          ) : todayRedemptions.length === 0 ? (
            <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>No redemptions yet today.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e9ecef' }}>
                  <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left', color: '#6b7280', fontWeight: 600 }}>Time</th>
                  <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left', color: '#6b7280', fontWeight: 600 }}>Deal</th>
                  <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left', color: '#6b7280', fontWeight: 600 }}>Venue</th>
                </tr>
              </thead>
              <tbody>
                {todayRedemptions.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid #f9fafb' }}>
                    <td style={{ padding: '0.65rem 0.75rem', color: '#374151' }}>{formatTime(r.redeemed_at)}</td>
                    <td style={{ padding: '0.65rem 0.75rem', color: '#374151' }}>{r.deal_name}</td>
                    <td style={{ padding: '0.65rem 0.75rem', color: '#6b7280' }}>{r.venue_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
