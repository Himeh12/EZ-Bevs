import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { venuesAPI } from '../services/api.js';

export default function VenueList() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    venuesAPI.list()
      .then((res) => setVenues(res.data.venues || []))
      .catch(() => setError('Could not load venues. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = venues.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.city.toLowerCase().includes(search.toLowerCase()) ||
      v.state.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f8f9fa' }}>
      <nav style={{ background: '#1a1a2e', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard" style={{ fontWeight: 900, color: '#f4a261', textDecoration: 'none', fontSize: '1.25rem' }}>EZ-Bevs</Link>
        <Link to="/dashboard" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: '0.9rem' }}>&larr; Dashboard</Link>
      </nav>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1a1a2e', marginBottom: '0.5rem' }}>Participating Venues</h1>
        <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>{venues.length} venues with active BOGO deals</p>

        <input
          type="text"
          placeholder="Search by name, city, or state..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '1rem', marginBottom: '1.5rem', boxSizing: 'border-box' }}
        />

        {loading && <p style={{ color: '#6b7280' }}>Loading venues...</p>}
        {error && <p style={{ color: '#dc2626' }}>{error}</p>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {filtered.map((venue) => (
            <Link
              key={venue.id}
              to={`/venues/${venue.id}`}
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e9ecef', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', transition: 'box-shadow 0.2s' }}>
                <div style={{ background: '#1a1a2e', padding: '1rem 1.5rem' }}>
                  <h3 style={{ margin: 0, color: '#fff', fontSize: '1rem' }}>{venue.name}</h3>
                  <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
                    {venue.address}, {venue.city}, {venue.state} {venue.zip}
                  </p>
                </div>
                <div style={{ padding: '1rem 1.5rem' }}>
                  <p style={{ margin: '0 0 0.75rem', color: '#e76f51', fontWeight: 700, fontSize: '0.9rem' }}>
                    {venue.deals?.length || 0} active deal{venue.deals?.length !== 1 ? 's' : ''}
                  </p>
                  {venue.deals?.slice(0, 2).map((deal) => (
                    <div key={deal.id} style={{ fontSize: '0.85rem', color: '#374151', marginBottom: '0.35rem' }}>
                      <span style={{ fontWeight: 600 }}>{deal.name}</span>
                      {' '}&mdash; {deal.drink_category}
                    </div>
                  ))}
                  <p style={{ margin: '0.75rem 0 0', color: '#9ca3af', fontSize: '0.8rem' }}>Click to view details &rarr;</p>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {filtered.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
            No venues found matching "{search}"
          </div>
        )}
      </div>
    </div>
  );
}
