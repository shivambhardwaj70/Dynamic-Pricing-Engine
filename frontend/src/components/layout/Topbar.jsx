/**
 * src/components/layout/Topbar.jsx
 *
 * Single-row Horizontal Navigation Bar inspired by minimalist editorial layouts:
 *  - Left:   DynaPricer logo & brand name
 *  - Centre: Dashboard | Products | Inventory | Competitors | Pricing History
 *            (single horizontal row, generous spacing, active thin underline,
 *             horizontally scrollable on small screens—no vertical sidebar)
 *  - Right:  Live Backend API health status + 3D tilt motion toggle
 */
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Tooltip,
  CircularProgress,
  ButtonBase,
  Avatar,
  Menu,
  MenuItem,
  ListItemIcon,
  Divider,
} from '@mui/material';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import FiberManualRecordRoundedIcon from '@mui/icons-material/FiberManualRecordRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { healthApi } from '../../api/client';
import { OLIVE_TOKENS } from '../../theme/index';
import { useMotion } from '../common/MotionContext';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/', exact: true },
  { label: 'Products', path: '/products' },
  { label: 'Inventory', path: '/inventory' },
  { label: 'Competitors', path: '/competitors' },
  { label: 'Pricing History', path: '/pricing' },
];

export default function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { motionEnabled, toggleMotion } = useMotion();
  const { user, logout } = useAuth();

  // User account dropdown menu state
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const menuOpen = Boolean(menuAnchorEl);

  const handleOpenMenu = (event) => setMenuAnchorEl(event.currentTarget);
  const handleCloseMenu = () => setMenuAnchorEl(null);
  const handleLogout = async () => {
    handleCloseMenu();
    await logout();
    navigate('/login', { replace: true });
  };

  const userInitials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Backend health state (live polling preserved)
  const [apiStatus, setApiStatus] = useState('checking'); // 'online' | 'offline' | 'checking'

  useEffect(() => {
    const checkHealth = async () => {
      try {
        await healthApi.check();
        setApiStatus('online');
      } catch {
        setApiStatus('offline');
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const statusConfig = {
    online: { color: '#22C55E', textColor: '#166534', label: 'API Online' },
    offline: { color: '#EF4444', textColor: '#B91C1C', label: 'API Offline' },
    checking: { color: '#F59E0B', textColor: '#92400E', label: 'Checking...' },
  };
  const status = statusConfig[apiStatus];

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        width: '100%',
        backgroundColor: 'rgba(163, 173, 121, 0.94)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(34, 34, 34, 0.14)',
        color: OLIVE_TOKENS.textPrimary,
      }}
    >
      <Toolbar
        sx={{
          minHeight: { xs: 64, md: 68 },
          px: { xs: 2, sm: 3, md: 5 },
          maxWidth: 1400,
          width: '100%',
          mx: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: { xs: 2, md: 4 },
        }}
      >
        {/* ── LEFT: Brand Logo & Name ──────────────────────────────────── */}
        <ButtonBase
          onClick={() => navigate('/')}
          disableRipple
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            flexShrink: 0,
            borderRadius: 2,
            py: 0.5,
          }}
        >
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              backgroundColor: OLIVE_TOKENS.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(34, 34, 34, 0.16)',
            }}
          >
            <BoltRoundedIcon sx={{ color: '#FFFFFF', fontSize: 20 }} />
          </Box>
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: { xs: '1rem', md: '1.0625rem' },
              color: OLIVE_TOKENS.textPrimary,
              letterSpacing: '-0.025em',
            }}
          >
            DynaPricer
          </Typography>
        </ButtonBase>

        {/* ── CENTRE: Single-Row Horizontal Navigation (Scrollable on Mobile) ─ */}
        <Box
          component="nav"
          aria-label="Primary Navigation"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 2.5, sm: 3.5, md: 5 },
            overflowX: 'auto',
            whiteSpace: 'nowrap',
            py: 0.5,
            px: 1,
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <ButtonBase
                key={item.path}
                onClick={() => navigate(item.path)}
                disableRipple
                sx={{
                  position: 'relative',
                  pb: '6px',
                  pt: '4px',
                  px: 0.25,
                  flexShrink: 0,
                  fontSize: { xs: '0.8125rem', md: '0.875rem' },
                  fontWeight: active ? 700 : 500,
                  color: active ? OLIVE_TOKENS.textPrimary : 'rgba(34, 34, 34, 0.72)',
                  transition: 'color 0.18s ease',
                  '&:hover': {
                    color: OLIVE_TOKENS.textPrimary,
                  },
                  '&::after': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: '2px',
                    borderRadius: '9999px',
                    backgroundColor: OLIVE_TOKENS.secondary,
                    transform: active ? 'scaleX(1)' : 'scaleX(0)',
                    transformOrigin: 'center',
                    transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
                  },
                  '&:hover::after': {
                    transform: active ? 'scaleX(1)' : 'scaleX(0.45)',
                  },
                }}
              >
                {item.label}
              </ButtonBase>
            );
          })}
        </Box>

        {/* ── RIGHT: Utility Actions (API Health + 3D Toggle) ──────────── */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
          <Tooltip title={status.label} arrow>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                backgroundColor: '#FFFFFF',
                border: `1px solid ${OLIVE_TOKENS.border}`,
                borderRadius: 20,
                px: 1.5,
                py: 0.5,
                cursor: 'default',
                boxShadow: '0 2px 6px rgba(34, 34, 34, 0.06)',
              }}
            >
              {apiStatus === 'checking' ? (
                <CircularProgress size={10} sx={{ color: status.color }} />
              ) : (
                <FiberManualRecordRoundedIcon sx={{ fontSize: 10, color: status.color }} />
              )}
              <Typography
                sx={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: status.textColor,
                  display: { xs: 'none', sm: 'block' },
                }}
              >
                {status.label}
              </Typography>
            </Box>
          </Tooltip>

          <Tooltip title={motionEnabled ? 'Disable 3D card tilt' : 'Enable 3D card tilt'} arrow>
            <ButtonBase
              onClick={toggleMotion}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                backgroundColor: motionEnabled ? OLIVE_TOKENS.secondary : '#FFFFFF',
                color: motionEnabled ? '#FFFFFF' : OLIVE_TOKENS.textPrimary,
                border: `1px solid ${motionEnabled ? OLIVE_TOKENS.secondary : OLIVE_TOKENS.border}`,
                borderRadius: 20,
                px: 1.25,
                py: 0.5,
                fontSize: '0.75rem',
                fontWeight: 700,
                transition: 'all 0.18s ease',
              }}
            >
              <ViewInArRoundedIcon sx={{ fontSize: 14 }} />
              <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                3D: {motionEnabled ? 'ON' : 'OFF'}
              </Box>
            </ButtonBase>
          </Tooltip>

          {user && (
            <>
              <Tooltip title="Account" arrow>
                <ButtonBase
                  onClick={handleOpenMenu}
                  aria-controls={menuOpen ? 'account-menu' : undefined}
                  aria-haspopup="true"
                  aria-expanded={menuOpen ? 'true' : undefined}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    backgroundColor: '#FFFFFF',
                    border: `1px solid ${OLIVE_TOKENS.border}`,
                    borderRadius: 20,
                    pl: 0.5,
                    pr: { xs: 0.5, md: 1.5 },
                    py: 0.35,
                    boxShadow: '0 2px 6px rgba(34, 34, 34, 0.06)',
                  }}
                >
                  <Avatar
                    src={user.avatar || undefined}
                    alt={user.name || 'User'}
                    sx={{
                      width: 26,
                      height: 26,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: OLIVE_TOKENS.primary,
                      color: '#FFFFFF',
                    }}
                  >
                    {userInitials}
                  </Avatar>
                  <Typography
                    sx={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: OLIVE_TOKENS.textPrimary,
                      display: { xs: 'none', md: 'block' },
                      maxWidth: 110,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user.name}
                  </Typography>
                </ButtonBase>
              </Tooltip>

              <Menu
                id="account-menu"
                anchorEl={menuAnchorEl}
                open={menuOpen}
                onClose={handleCloseMenu}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                PaperProps={{
                  sx: {
                    mt: 1,
                    minWidth: 210,
                    borderRadius: 3,
                    border: `1px solid ${OLIVE_TOKENS.border}`,
                    boxShadow: '0 10px 28px rgba(34,34,34,0.12)',
                  },
                }}
              >
                <Box sx={{ px: 2, py: 1.25 }}>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: OLIVE_TOKENS.textPrimary }}>
                    {user.name}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: OLIVE_TOKENS.textSecondary }} noWrap>
                    {user.email}
                  </Typography>
                </Box>
                <Divider />
                <MenuItem onClick={handleLogout} sx={{ py: 1.1, fontSize: '0.85rem', fontWeight: 600 }}>
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <LogoutRoundedIcon fontSize="small" sx={{ color: '#B91C1C' }} />
                  </ListItemIcon>
                  Log out
                </MenuItem>
              </Menu>
            </>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}
