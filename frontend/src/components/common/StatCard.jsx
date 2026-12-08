/**
 * src/components/common/StatCard.jsx
 *
 * KPI metric card for Dashboard, Inventory, and Competitors.
 * Wrapped in Tilt3DCard for subtle 3D perspective depth on White (#FFFFFF) cards.
 */
import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Skeleton,
} from '@mui/material';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import Tilt3DCard from './Tilt3DCard';
import { OLIVE_TOKENS } from '../../theme/index';

// Color mapping for icon containers (Olive/Forest + semantic red/green/amber)
const COLOR_MAP = {
  primary: { bg: '#EEF2E6', icon: OLIVE_TOKENS.primary, shadow: 'rgba(102,119,68,0.18)' },
  success: { bg: '#DCFCE7', icon: '#166534', shadow: 'rgba(22,163,74,0.18)' },
  warning: { bg: '#FEF3C7', icon: '#B45309', shadow: 'rgba(217,119,6,0.18)' },
  error:   { bg: '#FEE2E2', icon: '#B91C1C', shadow: 'rgba(185,28,28,0.18)' },
  info:    { bg: '#E7F0EA', icon: OLIVE_TOKENS.secondary, shadow: 'rgba(40,92,53,0.18)' },
};

export default function StatCard({
  title,
  value,
  icon,
  color = 'primary',
  trend,
  subtitle,
  loading = false,
}) {
  const colors = COLOR_MAP[color] || COLOR_MAP.primary;
  const isPositiveTrend = trend > 0;

  if (loading) {
    return (
      <Card sx={{ height: '100%' }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Skeleton variant="rounded" width={48} height={48} />
            <Skeleton variant="rounded" width={60} height={24} />
          </Box>
          <Skeleton variant="text" width="60%" height={40} />
          <Skeleton variant="text" width="40%" height={20} sx={{ mt: 0.5 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Tilt3DCard maxTilt={5} sx={{ height: '100%', position: 'relative', overflow: 'visible' }}>
      <CardContent>
        {/* ── Top Row: Icon + Trend Badge ────────────────────────────── */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2.5 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 2.5,
              backgroundColor: colors.bg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 4px 12px ${colors.shadow}`,
              '& svg': { fontSize: 24, color: colors.icon },
            }}
          >
            {icon}
          </Box>

          {trend !== undefined && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.25,
                backgroundColor: isPositiveTrend ? '#DCFCE7' : '#FEE2E2',
                color: isPositiveTrend ? '#166534' : '#B91C1C',
                borderRadius: 10,
                px: 1,
                py: 0.25,
              }}
            >
              {isPositiveTrend
                ? <TrendingUpRoundedIcon sx={{ fontSize: 14 }} />
                : <TrendingDownRoundedIcon sx={{ fontSize: 14 }} />
              }
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, lineHeight: 1 }}>
                {isPositiveTrend ? '+' : ''}{trend}%
              </Typography>
            </Box>
          )}
        </Box>

        {/* ── Metric Value ───────────────────────────────────────────── */}
        <Typography
          variant="h3"
          sx={{
            fontWeight: 800,
            fontSize: '1.875rem',
            color: 'text.primary',
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
            fontVariantNumeric: 'tabular-nums',
            mb: 0.5,
          }}
        >
          {value ?? '—'}
        </Typography>

        {/* ── Title ──────────────────────────────────────────────────── */}
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.875rem' }}
        >
          {title}
        </Typography>

        {/* ── Subtitle ───────────────────────────────────────────────── */}
        {subtitle && (
          <Typography variant="caption" sx={{ color: OLIVE_TOKENS.textMuted, mt: 0.5, display: 'block' }}>
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Tilt3DCard>
  );
}
