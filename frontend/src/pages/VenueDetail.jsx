import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { venuesAPI } from '../services/api.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function DealCard({ deal }) {
  const validDays = Array.isArray(deal.valid_days) ? deal.valid_days : JSON.parse(deal.valid_days || '[0,1,2,3,4,5,6]');

  return (
    <div style={{ background: '#fff', border: '1px solid #e9ecef', borderRadius: '12px', padding: '1.5rem', marginBottom: '1rem', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <h3 style={{ margin: 0, color: '#1a1a2e', fontSize: '1.1rem' }}>{deal.name}</h3>
        <span style={{ background: '#e76f51', color: '#fff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700 }}>
          {deal.deal_type}
        </span>
      </div>
      {deal.description && <p style={{ color: '#6b7280', marginBottom: '0.75rem', fontSize: '0.9rem' }}>{deal.description}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
        <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 10px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 600 }}>
          {deal.drink_category}
        </span>
        {deal.max_drink_value_cents && (
          <span style={{ background: '#f0fdf4', color: '#166534', padding: '3px 10px', borderRadius: '20px', fontSize: '0.8rem' }}>
            Up to ${(deal.max_drink_value_cents / 100).toFixed(2)} value
          </span>
        )}
      </div>
      <div style={{ fontSize: '0.8rem', color: '#6b7280', marginBottom: '0.5rem' }}>
        Valid: {validDays.map((d) => DAY_NAMES[d]).join(', ')}
        {deal.valid_start_time && deal.valid_end_time && ` | ${deal.valid_start_time} – ${deal.valid_end_time}`}
      </div>
      {deal.restrictions && (
        <p style={{ fontSize: '0.8rem', color: '#9ca3af', fontStyle: 'italic', margin: '0.5rem 0 0' }}>
          Restrictions: {deal.restrictions}
        </p>
      )}
      <Link
        to={`/redeem/${deal.id}`}
        style={{ display: 'inline-block', marginTop: '1rem', background: '#e76f51', color: '#fff', padding: '0.6rem 1.25rem', borderRadius: '8px', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}
      >
        Get BOGO QR Code
      </Link>
    </div>
  );
}

export default function VenueDetail() {
  const { id } = useParams();
  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    venuesAPI.get(id)
      .then((res) => setVenue(res.data.venue))
      .catch(() => setError('Could not load venue details.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ padding: '4rem', textAlign: 'center', color: '#6b7280', fontFamily: 'system-ui' }}>Loading...</div>;
  if (error) return <div style={{ padding: '4rem', textAlign: 'center', color: '#dc2626', fontFamily: 'system-ui' }}>{error}</div>;
  if (!venue) return null;

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      <nav style={{ background: '#1a1a2e', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard" style={{ fontWeight: 900, color: '#f4a261', textDecoration: 'none', fontSize: '1.25rem' }}>EZ-Bevs</Link>
        <Link to="/venues" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>&larr; All Venues</Link>
      </nav>

      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '2rem' }}>
        {/* Venue header */}
        <div style={{ background: '#1a1a2e', color: '#fff', borderRadius: '16px', padding: '2rem', marginBottom: '2rem' }}>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.75rem', fontWeight: 900 }}>{venue.name}</h1>
          <p style={{ margin: '0 0 0.5rem', color: '#94a3b8' }}>{venue.address}, {venue.city}, {venue.state} {venue.zip}</p>
          {venue.phone && <p style={{ margin: '0 0 0.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>Phone: {venue.phone}</p>}
          {venue.website && (
            <a href={venue.website} target="_blank" rel="noopener noreferrer" style={{ color: '#f4a261', fontSize: '0.9rem' }}>
              Visit Website &rarr;
            </a>
          )}
          {venue.description && <p style={{ margin: '1rem 0 0', color: '#cbd5e1', fontSize: '0.9rem' }}>{venue.description}</p>}
        </div>

        {/* Deals */}
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem', color: '#1a1a2e' }}>
          Available Deals ({venue.deals?.length || 0})
        </h2>

        {venue.deals?.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', background: '#fff', borderRadius: '12px', color: '#6b7280' }}>
            No active deals at this venue right now. Check back soon!
          </div>
        ) : (
          venue.deals?.map((deal) => <DealCard key={deal.id} deal={deal} />)
        )}

        <p style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '2rem', textAlign: 'center' }}>
          BOGO deals are subject to availability. Venue staff must verify your age at point of service. Drink responsibly.
        </p>
      </div>
    </div>
  );
}
