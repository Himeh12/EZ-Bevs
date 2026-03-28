import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { subscriptionsAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Subscribe() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canceled = searchParams.get('canceled') === 'true';

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    subscriptionsAPI.getPlans()
      .then((res) => setPlans(res.data.plans || []))
      .catch(() => setError('Could not load plans. Please refresh.'));
  }, []);

  const handleSubscribe = async (planId) => {
    setError('');
    setLoading(true);
    setSelectedPlan(planId);

    try {
      const res = await subscriptionsAPI.createCheckout(planId);
      // Redirect to Stripe Checkout
      window.location.href = res.data.checkout_url;
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start checkout. Please try again.');
      setLoading(false);
      setSelectedPlan(null);
    }
  };

  const cardStyle = (featured) => ({
    border: `2px solid ${featured ? '#e76f51' : '#e9ecef'}`,
    borderRadius: '16px',
    padding: '2rem',
    textAlign: 'center',
    background: featured ? '#fff5f0' : '#fff',
    position: 'relative',
    flex: 1,
    minWidth: '260px',
  });

  return (
    <div style={{ minHeight: '100vh', background: '#f8f9fa', padding: '3rem 2rem' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link to="/" style={{ fontWeight: 900, fontSize: '1.5rem', color: '#e76f51', textDecoration: 'none' }}>EZ-Bevs</Link>
          <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0 0', color: '#1a1a2e' }}>
            Choose Your Plan
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.5rem' }}>
            Unlimited BOGO drinks at every participating venue
          </p>
        </div>

        {canceled && (
          <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.5rem', textAlign: 'center', color: '#92400e' }}>
            Checkout was canceled. No charge was made. Choose a plan when you're ready.
          </div>
        )}

        {error && (
          <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem', color: '#991b1b', textAlign: 'center', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2rem' }}>
          {plans.map((plan) => {
            const isFeatured = plan.id === 'annual';
            const isSelected = selectedPlan === plan.id;

            return (
              <div key={plan.id} style={cardStyle(isFeatured)}>
                {isFeatured && (
                  <div style={{ position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)', background: '#e76f51', color: '#fff', padding: '4px 16px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>
                    Best Value
                  </div>
                )}
                <h2 style={{ margin: '0 0 0.5rem' }}>{plan.name}</h2>
                <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#1a1a2e' }}>{plan.price_display}</div>
                <div style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                  per {plan.interval}
                  {plan.monthly_equivalent && ` — ${plan.monthly_equivalent}`}
                </div>
                {plan.savings && (
                  <div style={{ color: '#e76f51', fontWeight: 700, fontSize: '0.9rem', marginBottom: '1rem' }}>{plan.savings}</div>
                )}
                <ul style={{ listStyle: 'none', padding: 0, margin: '1.5rem 0', textAlign: 'left' }}>
                  {plan.features.map((f, i) => (
                    <li key={i} style={{ padding: '0.4rem 0', borderBottom: '1px solid #f0f0f0', fontSize: '0.9rem' }}>
                      &#10003; {f}
                    </li>
                  ))}
                </ul>

                {/* California ARL disclosure - shown inline before CTA */}
                <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: '0.5rem 0 1rem' }}>
                  {plan.id === 'monthly'
                    ? 'Subscription auto-renews monthly at $9.99 until canceled.'
                    : 'Subscription auto-renews annually at $79.99 until canceled. You will receive a reminder 30 days before renewal.'}
                  {' '}Cancel anytime from your account.
                </p>

                <button
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={loading}
                  style={{
                    width: '100%', padding: '0.85rem',
                    background: loading && isSelected ? '#9ca3af' : (isFeatured ? '#e76f51' : '#1a1a2e'),
                    color: '#fff', border: 'none', borderRadius: '8px',
                    fontWeight: 700, fontSize: '1rem', cursor: loading ? 'not-allowed' : 'pointer',
                  }}
                >
                  {loading && isSelected ? 'Redirecting to Checkout...' : `Subscribe — ${plan.price_display}`}
                </button>
              </div>
            );
          })}
        </div>

        <div style={{ textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>
          <p>Secure checkout powered by Stripe. We never store your payment information.</p>
          <p>Cancel anytime — as easy as signing up (FTC compliant).</p>
          <p style={{ marginTop: '1rem' }}>
            <Link to="/dashboard" style={{ color: '#9ca3af' }}>Skip for now — go to dashboard</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
