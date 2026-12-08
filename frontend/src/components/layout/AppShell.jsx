/**
 * src/components/layout/AppShell.jsx
 *
 * Full-width application shell with single-row horizontal navigation.
 * Vertical sidebar removed per design specification; renders Topbar + main content over Soft Olive (#A3AD79).
 */
import React from 'react';
import { Box } from '@mui/material';
import Topbar from './Topbar';

export default function AppShell({ children }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: 'background.default',
      }}
    >
      {/* ── Single-Row Horizontal Navigation Bar ─────────────────────────── */}
      <Topbar />

      {/* ── Full-Width Main Content Area ─────────────────────────────────── */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: '100%',
          pt: { xs: '68px', md: '72px' },
          minHeight: '100vh',
          backgroundColor: 'background.default',
        }}
      >
        <Box
          sx={{
            p: { xs: 2, sm: 3, md: 4 },
            maxWidth: 1400,
            mx: 'auto',
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
