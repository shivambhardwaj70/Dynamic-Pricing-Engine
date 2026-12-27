/**
 * src/components/auth/ProtectedRoute.jsx
 *
 * Route guard for authenticated pages.
 * - While checking the session (GET /api/auth/me), renders a loader to avoid flicker.
 * - If unauthenticated, redirects to /login while remembering the original route.
 *
 * Note: Frontend route guards improve UX only. Real security is enforced by the
 * backend `protect` middleware on every API request!
 */
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../common/LoadingState';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <PageLoader message="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
