/**
 * src/components/common/PageHeader.jsx
 *
 * Consistent page header used at the top of every page.
 * Styled with high-contrast Dark Charcoal (#222222) directly over Soft Olive (#A3AD79).
 */
import React from 'react';
import { Box, Typography, Divider } from '@mui/material';
import { OLIVE_TOKENS } from '../../theme/index';

export default function PageHeader({ title, subtitle, action, children }) {
  return (
    <Box sx={{ mb: 4 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          gap: 2,
          mb: 2,
        }}
      >
        <Box>
          <Typography
            variant="h2"
            sx={{
              fontWeight: 800,
              fontSize: { xs: '1.375rem', md: '1.625rem' },
              color: OLIVE_TOKENS.textPrimary,
              letterSpacing: '-0.025em',
              lineHeight: 1.2,
              mb: 0.5,
            }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              variant="body2"
              sx={{ color: 'rgba(34, 34, 34, 0.82)', fontSize: '0.9375rem', maxWidth: 620, fontWeight: 500 }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>

        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Box>

      {children}

      <Divider sx={{ mt: 2, borderColor: 'rgba(34, 34, 34, 0.16)' }} />
    </Box>
  );
}
