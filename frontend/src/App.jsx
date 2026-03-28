import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';

// Page imports
import Landing from './pages/Landing.jsx';
import Register from './pages/Register.jsx';
import Login from './pages/Login.jsx';
import AgeVerification from './pages/AgeVerification.jsx';
import Subscribe from './pages/Subscribe.jsx';
import Dashboard from './pages/Dashboard.jsx';
import VenueList from './pages/VenueList.jsx';
import VenueDetail from './pages/VenueDetail.jsx';
import RedeemDeal from './pages/RedeemDeal.jsx';
import RedemptionHistory from './pages/RedemptionHistory.jsx';
import VenueAdmin from './pages/VenueAdmin.jsx';

// ─── ProtectedRoute ───────────────────────────────────────────────────────────
/**
 * Redirects unauthenticated users to /login.
 * Passes original location so login can redirect back after auth.
 */
function ProtectedRoute({ children, requireVenueAdmin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireVenueAdmin && user.role !== 'venue_admin' && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// ─── App ──────────────────────────────────────────────────────────────────────

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />

      {/* Semi-protected: requires login but not subscription */}
      <Route
        path="/verify-age"
        element={
          <ProtectedRoute>
            <AgeVerification />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subscribe"
        element={
          <ProtectedRoute>
            <Subscribe />
          </ProtectedRoute>
        }
      />

      {/* Protected routes (requires login + subscription enforced at API level) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/venues"
        element={
          <ProtectedRoute>
            <VenueList />
          </ProtectedRoute>
        }
      />
      <Route
        path="/venues/:id"
        element={
          <ProtectedRoute>
            <VenueDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/redeem/:dealId"
        element={
          <ProtectedRoute>
            <RedeemDeal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <RedemptionHistory />
          </ProtectedRoute>
        }
      />

      {/* Venue admin routes */}
      <Route
        path="/admin/venue"
        element={
          <ProtectedRoute requireVenueAdmin>
            <VenueAdmin />
          </ProtectedRoute>
        }
      />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
