/**
 * src/theme/index.js
 *
 * Global Material UI theme & CSS variables for DynaPricer (Olive Green + White).
 *
 * Design tokens:
 *  - Main Background: Soft Olive (#A3AD79)
 *  - Primary Accent:  Olive Green (#667744)
 *  - Secondary Accent: Forest Green (#285C35)
 *  - Cards / Paper:   Pure White (#FFFFFF)
 *  - Primary Text:    Dark Charcoal (#222222)
 */
import { createTheme, alpha } from '@mui/material/styles';

// ─── Olive Green + White Palette Constants ───────────────────────────────────
export const OLIVE_TOKENS = {
  mainBg: '#A3AD79',
  primary: '#667744',
  primaryHover: '#556437',
  secondary: '#285C35',
  cardBg: '#FFFFFF',
  textPrimary: '#222222',
  textSecondary: '#52574A',
  textMuted: '#757B6B',
  surfaceSubtle: '#F4F6EE',
  surfaceSoftTint: '#E9EDE0',
  border: '#DCE2C8',
  borderStrong: '#BFC9A2',
};

// ─── Status / Semantic Colors (used in StatusBadge & indicators) ──────────────
export const STATUS_COLORS = {
  LOW_STOCK: { bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444' },
  HIGH_STOCK: { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' },
  NORMAL_STOCK: { bg: '#DCFCE7', text: '#166534', dot: '#22C55E' },
};

const theme = createTheme({
  // ── Typography ─────────────────────────────────────────────────────────────
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 700,
    h1: { fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.03em' },
    h2: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em' },
    h3: { fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.01em' },
    h4: { fontSize: '1.125rem', fontWeight: 600 },
    h5: { fontSize: '1rem', fontWeight: 600 },
    h6: { fontSize: '0.875rem', fontWeight: 600 },
    body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
    body2: { fontSize: '0.875rem', lineHeight: 1.6, color: OLIVE_TOKENS.textSecondary },
    caption: { fontSize: '0.75rem', letterSpacing: '0.02em' },
    button: { fontWeight: 600, letterSpacing: '0.01em', textTransform: 'none' },
    overline: { fontWeight: 700, letterSpacing: '0.08em', fontSize: '0.6875rem' },
  },

  // ── Color Palette ──────────────────────────────────────────────────────────
  palette: {
    mode: 'light',
    primary: {
      main: OLIVE_TOKENS.primary,
      light: '#7E9058',
      dark: OLIVE_TOKENS.secondary,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: OLIVE_TOKENS.secondary,
      light: '#3A7D4A',
      dark: '#1B4024',
      contrastText: '#FFFFFF',
    },
    background: {
      default: OLIVE_TOKENS.mainBg,
      paper: OLIVE_TOKENS.cardBg,
    },
    text: {
      primary: OLIVE_TOKENS.textPrimary,
      secondary: OLIVE_TOKENS.textSecondary,
      disabled: '#9CA38F',
    },
    divider: OLIVE_TOKENS.border,
    success: { main: '#22C55E', light: '#86EFAC', dark: '#166534', contrastText: '#fff' },
    warning: { main: '#F59E0B', light: '#FDE68A', dark: '#B45309', contrastText: '#fff' },
    error: { main: '#EF4444', light: '#FCA5A5', dark: '#B91C1C', contrastText: '#fff' },
    info: { main: OLIVE_TOKENS.secondary, light: OLIVE_TOKENS.surfaceSoftTint, dark: '#1B4024', contrastText: '#fff' },
    navy: { main: OLIVE_TOKENS.secondary },
  },

  // ── Shape ─────────────────────────────────────────────────────────────────
  shape: { borderRadius: 12 },

  // ── Shadows ───────────────────────────────────────────────────────────────
  shadows: [
    'none',
    '0 1px 3px rgba(34,34,34,0.06)',
    '0 4px 14px rgba(34,34,34,0.08)',
    '0 6px 20px rgba(34,34,34,0.10)',
    '0 10px 28px rgba(34,34,34,0.12)',
    '0 14px 34px rgba(34,34,34,0.14)',
    '0 18px 40px rgba(34,34,34,0.16)',
    '0 22px 48px rgba(34,34,34,0.18)',
    ...Array(17).fill('none'),
  ],

  // ── Component Overrides ────────────────────────────────────────────────────
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          '--dp-bg-main': OLIVE_TOKENS.mainBg,
          '--dp-olive-primary': OLIVE_TOKENS.primary,
          '--dp-forest-secondary': OLIVE_TOKENS.secondary,
          '--dp-card-bg': OLIVE_TOKENS.cardBg,
          '--dp-text-primary': OLIVE_TOKENS.textPrimary,
          '--dp-text-secondary': OLIVE_TOKENS.textSecondary,
          '--dp-surface-subtle': OLIVE_TOKENS.surfaceSubtle,
          '--dp-border': OLIVE_TOKENS.border,
        },
        '*': { boxSizing: 'border-box' },
        body: {
          backgroundColor: OLIVE_TOKENS.mainBg,
          color: OLIVE_TOKENS.textPrimary,
          fontFamily: '"Inter", sans-serif',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        '::-webkit-scrollbar': { width: '6px', height: '6px' },
        '::-webkit-scrollbar-track': { background: 'transparent' },
        '::-webkit-scrollbar-thumb': { background: 'rgba(34,34,34,0.28)', borderRadius: '3px' },
        '::-webkit-scrollbar-thumb:hover': { background: 'rgba(34,34,34,0.45)' },
      },
    },

    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: OLIVE_TOKENS.cardBg,
          borderRadius: 16,
          border: `1px solid ${OLIVE_TOKENS.border}`,
          boxShadow: '0 4px 20px rgba(34, 34, 34, 0.08)',
          transition: 'box-shadow 0.2s ease, transform 0.2s ease',
          '&:hover': { boxShadow: '0 10px 28px rgba(34, 34, 34, 0.13)' },
        },
      },
    },

    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: '24px',
          '&:last-child': { paddingBottom: '24px' },
        },
      },
    },

    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontWeight: 600,
          fontSize: '0.875rem',
          padding: '8px 20px',
          transition: 'all 0.15s ease',
        },
        containedPrimary: {
          backgroundColor: OLIVE_TOKENS.primary,
          color: '#FFFFFF',
          '&:hover': {
            backgroundColor: OLIVE_TOKENS.secondary,
            transform: 'translateY(-1px)',
            boxShadow: '0 6px 16px rgba(40, 92, 53, 0.25)',
          },
        },
        outlinedPrimary: {
          borderColor: OLIVE_TOKENS.primary,
          color: OLIVE_TOKENS.secondary,
          borderWidth: '1.5px',
          '&:hover': {
            borderWidth: '1.5px',
            borderColor: OLIVE_TOKENS.secondary,
            backgroundColor: OLIVE_TOKENS.surfaceSubtle,
          },
        },
      },
    },

    MuiTextField: {
      defaultProps: { size: 'small', variant: 'outlined' },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 10,
            backgroundColor: '#FFFFFF',
            transition: 'box-shadow 0.15s ease',
            '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(OLIVE_TOKENS.primary, 0.18)}` },
          },
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: OLIVE_TOKENS.primary,
            borderWidth: '2px',
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, fontSize: '0.75rem', borderRadius: 8 },
      },
    },

    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            backgroundColor: OLIVE_TOKENS.surfaceSubtle,
            color: OLIVE_TOKENS.textSecondary,
            fontWeight: 700,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            borderBottom: `2px solid ${OLIVE_TOKENS.border}`,
            padding: '12px 16px',
          },
        },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${OLIVE_TOKENS.surfaceSoftTint}`,
          padding: '14px 16px',
          fontSize: '0.875rem',
          color: OLIVE_TOKENS.textPrimary,
        },
      },
    },

    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:hover': { backgroundColor: OLIVE_TOKENS.surfaceSubtle },
          '&:last-child td': { borderBottom: 'none' },
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 20, padding: '8px' },
      },
    },

    MuiDialogTitle: {
      styleOverrides: {
        root: { fontWeight: 700, fontSize: '1.125rem', paddingBottom: '8px', color: OLIVE_TOKENS.textPrimary },
      },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 6 },
      },
    },

    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 10, fontWeight: 500 },
      },
    },

    MuiSnackbar: {
      defaultProps: { anchorOrigin: { vertical: 'bottom', horizontal: 'right' } },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: OLIVE_TOKENS.textPrimary,
          color: '#FFFFFF',
          fontSize: '0.75rem',
          borderRadius: 8,
          fontWeight: 500,
        },
      },
    },
  },
});

export default theme;
