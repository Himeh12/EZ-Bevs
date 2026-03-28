import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { venuesAPI } from '../services/api.js';

const styles = {
  page: { fontFamily: 'system-ui, sans-serif', color: '#1a1a2e', lineHeight: 1.6 },
  nav: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '1rem 2rem', background: '#1a1a2e', color: '#fff',
  },
  navBrand: { fontSize: '1.5rem', fontWeight: 800, color: '#f4a261', textDecoration: 'none' },
  navLinks: { display: 'flex', gap: '1rem', alignItems: 'center' },
  navLink: { color: '#fff', textDecoration: 'none', padding: '0.5rem 1rem' },
  btnPrimary: {
    background: '#e76f51', color: '#fff', border: 'none', padding: '0.75rem 1.75rem',
    borderRadius: '8px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer', textDecoration: 'none',
  },
  btnSecondary: {
    background: 'transparent', color: '#fff', border: '2px solid #fff',
    padding: '0.7rem 1.5rem', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', textDecoration: 'none',
  },
  hero: {
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 60%, #0f3460 100%)',
    color: '#fff', textAlign: 'center', padding: '6rem 2rem 5rem',
  },
  heroTagline: { color: '#f4a261', fontSize: '0.9rem', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '1rem' },
  heroH1: { fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 900, margin: '0 0 1.5rem', lineHeight: 1.1 },
  heroSub: { fontSize: '1.2rem', color: '#cbd5e1', maxWidth: '600px', margin: '0 auto 2.5rem' },
  heroCta: { display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' },
  section: { padding: '4rem 2rem', maxWidth: '1100px', margin: '0 auto' },
  sectionTitle: { textAlign: 'center', fontSize: '2rem', fontWeight: 800, marginBottom: '3rem' },
  stepsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '2rem' },
  stepCard: {
    textAlign: 'center', padding: '2rem', background: '#f8f9fa',
    borderRadius: '12px', border: '1px solid #e9ecef',
  },
  stepNumber: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: '3rem', height: '3rem', background: '#e76f51', color: '#fff',
    borderRadius: '50%', fontSize: '1.3rem', fontWeight: 800, marginBottom: '1rem',
  },
  pricingGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', maxWidth: '700px', margin: '0 auto' },
  pricingCard: {
    border: '2px solid #e9ecef', borderRadius: '16px', padding: '2rem',
    textAlign: 'center', position: 'relative',
  },
  pricingCardFeatured: {
    border: '2px solid #e76f51', borderRadius: '16px', padding: '2rem',
    textAlign: 'center', background: '#fff5f0',
  },
  badge: {
    position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)',
    background: '#e76f51', color: '#fff', padding: '4px 16px', borderRadius: '20px',
    fontSize: '0.8rem', fontWeight: 700,
  },
  price: { fontSize: '2.5rem', fontWeight: 900, color: '#1a1a2e' },
  pricePer: { color: '#6b7280', fontSize: '0.9rem' },
  featureList: { listStyle: 'none', padding: 0, margin: '1.5rem 0', textAlign: 'left' },
  featureItem: { padding: '0.4rem 0', borderBottom: '1px solid #f0f0f0' },
  venuesSection: { background: '#f8f9fa', padding: '4rem 2rem' },
  venueGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.5rem', maxWidth: '1100px', margin: '0 auto' },
  venueCard: {
    background: '#fff', borderRadius: '12px', padding: '1.5rem',
    border: '1px solid #e9ecef', boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  footer: { background: '#1a1a2e', color: '#94a3b8', textAlign: 'center', padding: '2rem', fontSize: '0.9rem' },
};

export default function Landing() {
  const [venues, setVenues] = useState([]);

  useEffect(() => {
    venuesAPI.list()
      .then((res) => setVenues(res.data.venues || []))
      .catch(() => {}); // Non-critical - page renders without venues
  }, []);

  return (
    <div style={styles.page}>
      {/* ─── Nav ─────────────────────────────────────────────────────── */}
      <nav style={styles.nav}>
        <a href="/" style={styles.navBrand}>EZ-Bevs</a>
        <div style={styles.navLinks}>
          <a href="#how-it-works" style={styles.navLink}>How It Works</a>
          <a href="#pricing" style={styles.navLink}>Pricing</a>
          <Link to="/login" style={styles.navLink}>Log In</Link>
          <Link to="/register" style={{ ...styles.btnPrimary, fontSize: '0.9rem', padding: '0.5rem 1.25rem' }}>
            Get Started
          </Link>
        </div>
      </nav>

      {/* ─── Hero ────────────────────────────────────────────────────── */}
      <section style={styles.hero}>
        <p style={styles.heroTagline}>For bars & cocktail lounges</p>
        <h1 style={styles.heroH1}>
          Your Bar Subscription.<br />Unlimited BOGO Drinks.
        </h1>
        <p style={styles.heroSub}>
          One subscription gives you buy-one-get-one-free drinks at every participating bar and
          cocktail lounge. Show your QR code, your bartender handles the rest.
        </p>
        <div style={styles.heroCta}>
          <Link to="/register" style={styles.btnPrimary}>Start for $9.99/mo</Link>
          <a href="#how-it-works" style={styles.btnSecondary}>See How It Works</a>
        </div>
        <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '1.5rem' }}>
          Must be 21 or older. Age verification required.
        </p>
      </section>

      {/* ─── How It Works ────────────────────────────────────────────── */}
      <section id="how-it-works" style={styles.section}>
        <h2 style={styles.sectionTitle}>How EZ-Bevs Works</h2>
        <div style={styles.stepsGrid}>
          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>1</div>
            <h3>Subscribe</h3>
            <p>Sign up and verify your age. Choose monthly ($9.99) or annual ($79.99) — cancel anytime.</p>
          </div>
          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>2</div>
            <h3>Find a Deal</h3>
            <p>Browse participating bars near you. Every venue offers BOGO on cocktails, beer, wine, or all drinks.</p>
          </div>
          <div style={styles.stepCard}>
            <div style={styles.stepNumber}>3</div>
            <h3>Show Your Code</h3>
            <p>Generate a QR code in the app and show it to your bartender. They scan it — you drink for less.</p>
          </div>
        </div>
      </section>

      {/* ─── Pricing ─────────────────────────────────────────────────── */}
      <section id="pricing" style={{ ...styles.section, background: '#fff' }}>
        <h2 style={styles.sectionTitle}>Simple, Transparent Pricing</h2>
        <div style={styles.pricingGrid}>
          <div style={styles.pricingCard}>
            <h3>Monthly</h3>
            <div style={styles.price}>$9.99</div>
            <div style={styles.pricePer}>per month</div>
            <ul style={styles.featureList}>
              <li style={styles.featureItem}>Unlimited BOGO deals</li>
              <li style={styles.featureItem}>Up to 2 redemptions/day</li>
              <li style={styles.featureItem}>All drink categories</li>
              <li style={styles.featureItem}>Cancel anytime</li>
            </ul>
            <Link to="/register" style={{ ...styles.btnPrimary, display: 'block', textAlign: 'center' }}>
              Get Started
            </Link>
          </div>
          <div style={styles.pricingCardFeatured}>
            <div style={styles.badge}>Best Value</div>
            <h3>Annual</h3>
            <div style={styles.price}>$79.99</div>
            <div style={styles.pricePer}>per year &mdash; just $6.67/mo</div>
            <p style={{ color: '#e76f51', fontWeight: 700, marginTop: '0.5rem' }}>Save 33%</p>
            <ul style={styles.featureList}>
              <li style={styles.featureItem}>Everything in Monthly</li>
              <li style={styles.featureItem}>33% savings</li>
              <li style={styles.featureItem}>Priority support</li>
              <li style={styles.featureItem}>Early venue access</li>
            </ul>
            <Link to="/register" style={{ ...styles.btnPrimary, display: 'block', textAlign: 'center' }}>
              Save with Annual
            </Link>
          </div>
        </div>
        <p style={{ textAlign: 'center', color: '#6b7280', marginTop: '2rem', fontSize: '0.85rem' }}>
          Subscriptions auto-renew. Cancel anytime from your account dashboard. You must be 21+.
        </p>
      </section>

      {/* ─── Venues ──────────────────────────────────────────────────── */}
      {venues.length > 0 && (
        <section style={styles.venuesSection}>
          <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
            <h2 style={{ ...styles.sectionTitle, marginBottom: '2rem' }}>Participating Venues</h2>
            <div style={styles.venueGrid}>
              {venues.slice(0, 8).map((v) => (
                <div key={v.id} style={styles.venueCard}>
                  <h4 style={{ margin: '0 0 0.25rem' }}>{v.name}</h4>
                  <p style={{ color: '#6b7280', fontSize: '0.9rem', margin: '0 0 0.5rem' }}>
                    {v.city}, {v.state}
                  </p>
                  <p style={{ color: '#e76f51', fontSize: '0.85rem', fontWeight: 600, margin: 0 }}>
                    {v.deals?.length || 0} deal{v.deals?.length !== 1 ? 's' : ''} available
                  </p>
                </div>
              ))}
            </div>
            {venues.length > 8 && (
              <p style={{ textAlign: 'center', marginTop: '2rem' }}>
                <Link to="/register" style={{ color: '#e76f51', fontWeight: 700 }}>
                  Sign up to see all {venues.length} venues &rarr;
                </Link>
              </p>
            )}
          </div>
        </section>
      )}

      {/* ─── CTA ─────────────────────────────────────────────────────── */}
      <section style={{ background: '#e76f51', color: '#fff', textAlign: 'center', padding: '4rem 2rem' }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 900, margin: '0 0 1rem' }}>
          Ready to drink smarter?
        </h2>
        <p style={{ fontSize: '1.1rem', marginBottom: '2rem', color: '#fff5f0' }}>
          Join thousands of members saving on every night out.
        </p>
        <Link to="/register" style={{ ...styles.btnSecondary, fontSize: '1.1rem', padding: '0.85rem 2rem' }}>
          Get Started Today
        </Link>
      </section>

      {/* ─── Footer ──────────────────────────────────────────────────── */}
      <footer style={styles.footer}>
        <p>
          &copy; {new Date().getFullYear()} EZ-Bevs. All rights reserved. &nbsp;|&nbsp;
          Must be 21 or older to use EZ-Bevs. &nbsp;|&nbsp;
          Drink Responsibly. &nbsp;|&nbsp;
          <a href="/privacy" style={{ color: '#94a3b8' }}>Privacy Policy</a> &nbsp;|&nbsp;
          <a href="/terms" style={{ color: '#94a3b8' }}>Terms of Service</a>
        </p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
          If you or someone you know needs help with alcohol, call SAMHSA: 1-800-662-4357
        </p>
      </footer>
    </div>
  );
}
