import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { userAPI, venuesAPI } from '../services/api.js';

function SubscriptionStatusCard({ subscription, onSubscribe }) {
  if (!subscription || !subscription.is_active) {
    return (
      <div style={{ background: '#fff5f0', border: '2px solid #e76f51', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
        <h3 style={{ margin: '0 0 0.5rem', color: '#9a3412' }}>No Active Subscription</h3>
        <p style={{ margin: '0 0 1rem', color: '#6b7280' }}>Subscribe to access unlimited BOGO deals at all venues.</p>
        <Link
          to="/subscribe"
          style={{ background: '#e76f51', color: '#fff', padding: '0.6rem 1.25rem', borderRadius: '8px', textDecoration: 'none', fontWeight: 700 }}
        >
          Subscribe Now
        </Link>
      </div>
    );
  }

  const renewalDate = new Date(subscription.current_period_end).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  return (
    <div style={{ background: '#f0fdf4', border: '2px solid #86efac', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ margin: '0 0 0.25rem', color: '#14532d' }}>
            &#10003; Active Subscription
          </h3>
          <p style={{ margin: 0, color: '#166534', fontSize: '0.9rem' }}>
            {subscription.cancel_at_period_end
              ? `Cancels on ${renewalDate}`
              : `Renews ${renewalDate}`}
          </p>
        </div>
        <span style={{ background: '#86efac', color: '#14532d', padding: '4px 12px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: 700 }}>
          Active
        </span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [subscription, setSubscription] = useState(null);
  const [venues, setVenues] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    Promise.all([
      userAPI.getMySubscription().catch(() => ({ data: { subscription: null } })),
      venuesAPI.list().catch(() => ({ data: { venues: [] } })),
    ]).then(([subRes, venuesRes]) => {
      setSubscription(subRes.data.subscription);
      setVenues(venuesRes.data.venues || []);
    }).finally(() => setLoadingData(false));
  }, []);

  const navStyle = {
    background: '#1a1a2e', color: '#fff', padding: '1rem 2rem',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      {/* Nav */}
      <nav style={navStyle}>
        <Link to="/" style={{ fontWeight: 900, fontSize: '1.25rem', color: '#f4a261', textDecoration: 'none' }}>EZ-Bevs</Link>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link to="/venues" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>Venues</Link>
          <Link to="/history" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>History</Link>
          {(user?.role === 'venue_admin' || user?.role === 'admin') && (
            <Link to="/admin/venue" style={{ color: '#f4a261', textDecoration: 'none', fontSize: '0.9rem' }}>Staff Portal</Link>
          )}
          <button onClick={logout} style={{ background: 'transparent', border: '1px solid #475569', color: '#cbd5e1', padding: '0.4rem 0.85rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}>
            Log Out
          </button>
        </div>
      </nav>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem' }}>
        {/* Welcome */}
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1a1a2e', margin: '0 0 0.25rem' }}>
          Welcome back, {user?.first_name}!
        </h1>
        <p style={{ color: '#6b7280', marginBottom: '2rem' }}>
          Ready for tonight? Check your deals below.
        </p>

        {/* Age verification warning */}
        {!user?.age_verified && (
          <div style={{ background: '#fef3c7', border: '2px solid #f59e0b', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
            <h3 style={{ margin: '0 0 0.5rem', color: '#92400e' }}>Age Verification Required</h3>
            <p style={{ margin: '0 0 1rem', color: '#6b7280' }}>Complete age verification to start using deals.</p>
            <Link to="/verify-age" style={{ background: '#f59e0b', color: '#fff', padding: '0.6rem 1.25rem', borderRadius: '8px', textDecoration: 'none', fontWeight: 700 }}>
              Verify My Age
            </Link>
          </div>
        )}

        {/* Subscription status */}
        <SubscriptionStatusCard subscription={subscription} />

        {/* Deals near you */}
        {loadingData ? (
          <p style={{ color: '#6b7280' }}>Loading deals...</p>
        ) : (
          <>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', color: '#1a1a2e' }}>
              Deals Near You
            </h2>
            {venues.length === 0 ? (
              <div style={{ background: '#fff', borderRadius: '12px', padding: '2rem', textAlign: 'center', border: '1px solid #e9ecef', color: '#6b7280' }}>
                No venues available yet. Check back soon!
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
                {venues.map((venue) => (
                  <div key={venue.id} style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e9ecef', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <div style={{ background: '#1a1a2e', padding: '1rem 1.5rem' }}>
                      <h3 style={{ margin: 0, color: '#fff', fontSize: '1rem' }}>{venue.name}</h3>
                      <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>{venue.city}, {venue.state}</p>
                    </div>
                    <div style={{ padding: '1rem 1.5rem' }}>
                      {venue.deals?.length === 0 ? (
                        <p style={{ color: '#9ca3af', fontSize: '0.9rem', margin: 0 }}>No active deals</p>
                      ) : (
                        venue.deals?.slice(0, 2).map((deal) => (
                          <div key={deal.id} style={{ marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f0f0f0' }}>
                            <div style={{ fontWeight: 700, color: '#1a1a2e', fontSize: '0.9rem' }}>{deal.name}</div>
                            <div style={{ color: '#e76f51', fontSize: '0.8rem', fontWeight: 600 }}>{deal.deal_type} &mdash; {deal.drink_category}</div>
                          </div>
                        ))
                      )}
                      <Link
                        to={`/venues/${venue.id}`}
                        style={{ display: 'block', textAlign: 'center', background: '#e76f51', color: '#fff', padding: '0.6rem', borderRadius: '8px', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem', marginTop: '0.5rem' }}
                      >
                        View Deals &rarr;
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
