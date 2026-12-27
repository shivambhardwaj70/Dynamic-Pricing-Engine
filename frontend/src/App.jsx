/**
 * src/App.jsx
 *
 * Root Application Router with Lazy Loading, Auth Guards & Error Boundary
 *
 * Public Routes:
 *   /login       -> Sign In page (Olive + White theme)
 *   /signup      -> Create Account page (Olive + White theme)
 *
 * Protected Routes (require authenticated session):
 *   /            -> Dashboard (KPI overview, Recharts telemetry, audit logs)
 *   /products    -> Product Catalog (CRUD operations)
 *   /inventory   -> Inventory Management (stock tracking & badges)
 *   /competitors -> Competitor Pricing (feeds & market comparison)
 *   /pricing     -> Pricing Recommendation Engine
 */
import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ErrorBoundary from './components/common/ErrorBoundary';
import { PageLoader } from './components/common/LoadingState';

// ─── Code-Split Pages (Lazy Loaded on Demand) ─────────────────────────────────
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Competitors = lazy(() => import('./pages/Competitors'));
const Pricing = lazy(() => import('./pages/Pricing'));

function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<PageLoader message="Loading page..." />}>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            {/* Protected Application Routes */}
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <Suspense fallback={<PageLoader message="Loading page..." />}>
                      <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/products" element={<Products />} />
                        <Route path="/inventory" element={<Inventory />} />
                        <Route path="/competitors" element={<Competitors />} />
                        <Route path="/pricing" element={<Pricing />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </Suspense>
                  </AppShell>
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
