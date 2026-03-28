import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { redemptionsAPI } from '../services/api.js';

const STATUS_STYLES = {
  redeemed: { background: '#dcfce7', color: '#14532d', label: 'Redeemed' },
  pending:  { background: '#fef9c3', color: '#713f12', label: 'Pending' },
  expired:  { background: '#f1f5f9', color: '#475569', label: 'Expired' },
  voided:   { background: '#fee2e2', color: '#991b1b', label: 'Voided' },
};

export default function RedemptionHistory() {
  const [redemptions, setRedemptions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const LIMIT = 20;

  const fetchHistory = (newOffset = 0) => {
    setLoading(true);
    redemptionsAPI.history({ limit: LIMIT, offset: newOffset })
      .then((res) => {
        setRedemptions(res.data.redemptions || []);
        setTotal(res.data.total || 0);
        setOffset(newOffset);
      })
      .catch(() => setError('Could not load redemption history.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchHistory(0); }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    });
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      <nav style={{ background: '#1a1a2e', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard" style={{ fontWeight: 900, color: '#f4a261', textDecoration: 'none', fontSize: '1.25rem' }}>EZ-Bevs</Link>
        <Link to="/dashboard" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>&larr; Dashboard</Link>
      </nav>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1a1a2e', marginBottom: '0.25rem' }}>Redemption History</h1>
        <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>{total} total redemption{total !== 1 ? 's' : ''}</p>

        {error && <p style={{ color: '#dc2626' }}>{error}</p>}

        {loading ? (
          <p style={{ color: '#6b7280' }}>Loading...</p>
        ) : redemptions.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: '12px', padding: '3rem', textAlign: 'center', border: '1px solid #e9ecef', color: '#6b7280' }}>
            <p style={{ fontSize: '1.1rem', margin: '0 0 1rem' }}>No redemptions yet!</p>
            <Link to="/venues" style={{ color: '#e76f51', fontWeight: 700 }}>Browse venues to get started &rarr;</Link>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e9ecef', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ background: '#f8f9fa', borderBottom: '1px solid #e9ecef' }}>
                    <th style={{ padding: '0.85rem 1.25rem', textAlign: 'left', fontWeight: 700, color: '#374151' }}>Venue</th>
                    <th style={{ padding: '0.85rem 1rem', textAlign: 'left', fontWeight: 700, color: '#374151' }}>Deal</th>
                    <th style={{ padding: '0.85rem 1rem', textAlign: 'left', fontWeight: 700, color: '#374151' }}>Date</th>
                    <th style={{ padding: '0.85rem 1rem', textAlign: 'left', fontWeight: 700, color: '#374151' }}>Redeemed</th>
                    <th style={{ padding: '0.85rem 1.25rem', textAlign: 'left', fontWeight: 700, color: '#374151' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {redemptions.map((r, i) => {
                    const statusStyle = STATUS_STYLES[r.status] || STATUS_STYLES.expired;
                    return (
                      <tr key={r.id} style={{ borderBottom: i < redemptions.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <div style={{ fontWeight: 600 }}>{r.venue_name}</div>
                          <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>{r.city}, {r.state}</div>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ fontWeight: 500 }}>{r.deal_name}</div>
                          <div style={{ color: '#9ca3af', fontSize: '0.8rem' }}>{r.deal_type} &mdash; {r.drink_category}</div>
                        </td>
                        <td style={{ padding: '1rem', color: '#6b7280' }}>{formatDate(r.created_at)}</td>
                        <td style={{ padding: '1rem', color: '#6b7280' }}>{formatDate(r.redeemed_at)}</td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ ...statusStyle, padding: '3px 10px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>
                            {statusStyle.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {total > LIMIT && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
                <button
                  onClick={() => fetchHistory(offset - LIMIT)}
                  disabled={offset === 0}
                  style={{ background: '#fff', border: '1px solid #d1d5db', padding: '0.5rem 1rem', borderRadius: '8px', cursor: offset === 0 ? 'not-allowed' : 'pointer', color: offset === 0 ? '#9ca3af' : '#374151' }}
                >
                  &larr; Previous
                </button>
                <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                  {offset + 1}–{Math.min(offset + LIMIT, total)} of {total}
                </span>
                <button
                  onClick={() => fetchHistory(offset + LIMIT)}
                  disabled={offset + LIMIT >= total}
                  style={{ background: '#fff', border: '1px solid #d1d5db', padding: '0.5rem 1rem', borderRadius: '8px', cursor: offset + LIMIT >= total ? 'not-allowed' : 'pointer', color: offset + LIMIT >= total ? '#9ca3af' : '#374151' }}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
