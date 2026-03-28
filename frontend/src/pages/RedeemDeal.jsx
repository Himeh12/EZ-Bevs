import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { dealsAPI, redemptionsAPI } from '../services/api.js';

const QR_EXPIRY_SECONDS = 15 * 60; // 15 minutes

export default function RedeemDeal() {
  const { dealId } = useParams();
  const [deal, setDeal] = useState(null);
  const [loadingDeal, setLoadingDeal] = useState(true);
  const [dealError, setDealError] = useState('');

  const [qrToken, setQrToken] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  // Fetch deal details
  useEffect(() => {
    dealsAPI.get(dealId)
      .then((res) => setDeal(res.data.deal))
      .catch(() => setDealError('Could not load deal details.'))
      .finally(() => setLoadingDeal(false));
  }, [dealId]);

  // Countdown timer
  useEffect(() => {
    if (!expiresAt) return;

    const tick = () => {
      const remaining = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, remaining));
    };

    tick(); // immediate
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const isExpired = qrToken && secondsLeft === 0;

  const generateQR = useCallback(async () => {
    setGenerating(true);
    setGenError('');
    setQrToken(null);
    setExpiresAt(null);

    try {
      const res = await redemptionsAPI.generate(dealId);
      const { qr_token, expires_at } = res.data;
      setQrToken(qr_token);
      setExpiresAt(expires_at);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to generate QR code. Please try again.';
      const code = err.response?.data?.code;

      if (code === 'SUBSCRIPTION_REQUIRED') {
        setGenError('Active subscription required. Please subscribe to use deals.');
      } else if (code === 'DAILY_LIMIT_REACHED') {
        setGenError('Daily redemption limit reached (2 per day). Come back tomorrow!');
      } else if (code === 'BLACKOUT_PERIOD') {
        setGenError(msg);
      } else {
        setGenError(msg);
      }
    } finally {
      setGenerating(false);
    }
  }, [dealId]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const timerColor = secondsLeft > 60 ? '#16a34a' : secondsLeft > 30 ? '#d97706' : '#dc2626';

  if (loadingDeal) return <div style={{ padding: '4rem', textAlign: 'center', fontFamily: 'system-ui', color: '#6b7280' }}>Loading...</div>;
  if (dealError) return <div style={{ padding: '4rem', textAlign: 'center', fontFamily: 'system-ui', color: '#dc2626' }}>{dealError}</div>;

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      <nav style={{ background: '#1a1a2e', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard" style={{ fontWeight: 900, color: '#f4a261', textDecoration: 'none', fontSize: '1.25rem' }}>EZ-Bevs</Link>
        {deal && <Link to={`/venues/${deal.venue_id}`} style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>&larr; Back to Venue</Link>}
      </nav>

      <div style={{ maxWidth: '500px', margin: '0 auto', padding: '2rem' }}>
        {deal && (
          <div style={{ background: '#1a1a2e', color: '#fff', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
            <h1 style={{ margin: '0 0 0.25rem', fontSize: '1.25rem', fontWeight: 800 }}>{deal.name}</h1>
            <p style={{ margin: '0 0 0.25rem', color: '#94a3b8', fontSize: '0.9rem' }}>{deal.venue_name} &mdash; {deal.city}, {deal.state}</p>
            <p style={{ margin: 0 }}>
              <span style={{ background: '#e76f51', padding: '3px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700 }}>{deal.deal_type}</span>
              {' '}
              <span style={{ color: '#cbd5e1', fontSize: '0.85rem' }}>{deal.drink_category} drinks</span>
            </p>
            {deal.description && <p style={{ margin: '0.75rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>{deal.description}</p>}
          </div>
        )}

        {/* One redemption per venue per day warning */}
        <div style={{ background: '#fef9c3', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.5rem', fontSize: '0.85rem', color: '#92400e' }}>
          <strong>Limit: 2 redemptions per day</strong> across all venues. Show this code to your bartender — it can only be used once.
        </div>

        {/* QR Code display */}
        {qrToken && !isExpired ? (
          <div style={{ background: '#fff', borderRadius: '16px', padding: '2rem', textAlign: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', marginBottom: '1.5rem' }}>
            <p style={{ margin: '0 0 1rem', fontWeight: 700, color: '#1a1a2e', fontSize: '1rem' }}>
              Show this to your bartender
            </p>

            <div style={{ display: 'inline-block', padding: '1rem', border: '4px solid #e76f51', borderRadius: '12px', marginBottom: '1.5rem' }}>
              <QRCodeSVG
                value={qrToken}
                size={220}
                level="M"
                includeMargin={false}
              />
            </div>

            {/* Countdown */}
            <div style={{ background: '#f8f9fa', borderRadius: '8px', padding: '1rem', marginBottom: '1rem' }}>
              <p style={{ margin: '0 0 0.25rem', color: '#6b7280', fontSize: '0.85rem' }}>Expires in</p>
              <p style={{ margin: 0, fontSize: '2rem', fontWeight: 900, color: timerColor, fontVariantNumeric: 'tabular-nums' }}>
                {formatTime(secondsLeft)}
              </p>
              <div style={{ background: '#e9ecef', borderRadius: '4px', height: '4px', marginTop: '0.75rem', overflow: 'hidden' }}>
                <div style={{ background: timerColor, height: '100%', width: `${(secondsLeft / QR_EXPIRY_SECONDS) * 100}%`, transition: 'width 1s linear' }} />
              </div>
            </div>

            <p style={{ color: '#6b7280', fontSize: '0.8rem', margin: 0 }}>
              Bartender will scan or manually enter this code. Your ID may be checked.
            </p>
          </div>
        ) : isExpired ? (
          <div style={{ background: '#fff', borderRadius: '16px', padding: '2rem', textAlign: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>&#x23F0;</div>
            <h3 style={{ color: '#dc2626', margin: '0 0 0.5rem' }}>Code Expired</h3>
            <p style={{ color: '#6b7280', marginBottom: '1.5rem', fontSize: '0.9rem' }}>This QR code has expired. Generate a new one when ready to order.</p>
            <button
              onClick={generateQR}
              disabled={generating}
              style={{ background: '#e76f51', color: '#fff', border: 'none', padding: '0.85rem 2rem', borderRadius: '8px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}
            >
              Generate New Code
            </button>
          </div>
        ) : (
          <div style={{ background: '#fff', borderRadius: '16px', padding: '2rem', textAlign: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>&#x1F37A;</div>
            <h3 style={{ margin: '0 0 0.5rem', color: '#1a1a2e' }}>Ready to Redeem?</h3>
            <p style={{ color: '#6b7280', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              Generate your QR code at the bar — it's valid for 15 minutes.
            </p>
            <button
              onClick={generateQR}
              disabled={generating}
              style={{
                background: generating ? '#9ca3af' : '#e76f51', color: '#fff', border: 'none',
                padding: '0.85rem 2rem', borderRadius: '8px', fontWeight: 700, fontSize: '1rem',
                cursor: generating ? 'not-allowed' : 'pointer',
              }}
            >
              {generating ? 'Generating...' : 'Generate BOGO QR Code'}
            </button>
          </div>
        )}

        {genError && (
          <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem 1rem', color: '#991b1b', fontSize: '0.9rem', marginBottom: '1rem' }}>
            {genError}
            {genError.includes('subscription') && (
              <div style={{ marginTop: '0.5rem' }}>
                <Link to="/subscribe" style={{ color: '#991b1b', fontWeight: 700 }}>Subscribe now &rarr;</Link>
              </div>
            )}
          </div>
        )}

        <p style={{ textAlign: 'center', fontSize: '0.8rem', color: '#9ca3af' }}>
          Please drink responsibly. SAMHSA: 1-800-662-4357
        </p>
      </div>
    </div>
  );
}
