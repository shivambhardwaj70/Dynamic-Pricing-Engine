/**
 * src/pages/Dashboard.jsx
 *
 * Executive Analytics Dashboard (Home Screen: `/`)
 *
 * Capabilities:
 *  1. Concurrent Data Loading: Uses Promise.all to fetch Products, Inventory,
 *     Competitors, and Price History in parallel for high-performance initialization.
 *  2. 4 Top Executive KPI StatCards:
 *     - Total Products in Catalog (GET /api/products)
 *     - Low Stock Alerts (GET /api/inventory -> items with LOW_STOCK)
 *     - Total Price Adjustments Logged (GET /api/pricing/history)
 *     - Tracked Competitor Feeds (GET /api/competitor-prices)
 *  3. Interactive Product-Specific Price Adjustment Trend Chart (Recharts):
 *     - Product Selector dropdown to isolate pricing history for one specific product.
 *     - Automatically defaults to the first available product.
 *     - Renders two separate curves: Base Catalog Price vs AI Recommended Price.
 *     - X-axis plots historical timestamps; Y-axis plots price in ₹.
 *     - Completely excludes records from other products; handles empty states cleanly.
 *  4. Inventory Stock Health Distribution Bar Chart (Low vs Normal vs High Stock).
 *  5. Recent Price Changes Audit Table: Chronological log of recent recommendations.
 *  6. 1-click shortcut to launch the Pricing Recommendation Engine.
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';

// Recharts Visualizations
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Cell,
} from 'recharts';

// Icons
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import ProductionQuantityLimitsRoundedIcon from '@mui/icons-material/ProductionQuantityLimitsRounded';
import AutoGraphRoundedIcon from '@mui/icons-material/AutoGraphRounded';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';

// Common Components & API Client
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import Tilt3DCard from '../components/common/Tilt3DCard';
import StatusBadge from '../components/common/StatusBadge';
import { useMotion } from '../components/common/MotionContext';
import { LoadingState, ErrorState, EmptyState } from '../components/common/LoadingState';
import { productsApi, inventoryApi, competitorApi, pricingApi } from '../api/client';
import { OLIVE_TOKENS } from '../theme/index';

export default function Dashboard() {
  const navigate = useNavigate();
  const { motionEnabled } = useMotion();

  // ─── 1. State Variables ─────────────────────────────────────────────────────
  const [products, setProducts] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Selected product specifically for the Dynamic Price Adjustments chart
  const [selectedChartProductId, setSelectedChartProductId] = useState('');

  // ─── 2. Data Fetching Function ──────────────────────────────────────────────

  /**
   * Purpose:
   *   Fetches all data required for the executive dashboard concurrently
   *   using Promise.all from the 4 backend API endpoints.
   *
   * When it executes:
   *   - Automatically on component mount (initial load).
   *   - When user clicks "Retry" on an error alert.
   *
   * Inputs:
   *   None
   *
   * What it updates or calls:
   *   - Calls: productsApi.getAll(), inventoryApi.getAll(), competitorApi.getAll(), pricingApi.getHistory()
   *   - Updates: `products`, `inventory`, `competitors`, `history`, `loading`, `error`
   *   - Sets: default `selectedChartProductId` to the first product in the catalog.
   */
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Execute all 4 HTTP GET requests concurrently in parallel
      const [productsRes, inventoryRes, competitorRes, historyRes] = await Promise.all([
        productsApi.getAll(),
        inventoryApi.getAll(),
        competitorApi.getAll(),
        pricingApi.getHistory(),
      ]);

      const productList = productsRes.data.data || [];
      setProducts(productList);
      setInventory(inventoryRes.data.data || []);
      setCompetitors(competitorRes.data.data || []);
      setHistory(historyRes.data.data || []);

      // By default, select the first available product for the price adjustment chart
      if (productList.length > 0) {
        setSelectedChartProductId((prev) => prev || productList[0]._id);
      }
    } catch (err) {
      console.error('Failed to load dashboard metrics:', err);
      setError(err.message || 'Unable to connect to dynamic pricing backend services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Keep selectedChartProductId updated if products load after initial render
  useEffect(() => {
    if (products.length > 0 && !selectedChartProductId) {
      setSelectedChartProductId(products[0]._id);
    }
  }, [products, selectedChartProductId]);

  // ─── 3. Computed Metrics & Chart Data Preparation ───────────────────────────

  /**
   * Purpose:
   *   Calculates summary metric counters for the 4 top StatCards.
   */
  const metrics = useMemo(() => {
    const lowStockCount = inventory.filter((item) => item.stockStatus === 'LOW_STOCK').length;
    return {
      totalProducts: products.length,
      lowStockAlerts: lowStockCount,
      totalAdjustments: history.length,
      trackedCompetitors: competitors.length,
    };
  }, [products, inventory, history, competitors]);

  /**
   * Purpose:
   *   Finds the product object currently selected in the chart dropdown.
   */
  const selectedProduct = useMemo(() => {
    return products.find((p) => String(p._id) === String(selectedChartProductId)) || null;
  }, [products, selectedChartProductId]);

  /**
   * Purpose:
   *   Prepares chronological price history data for the Recharts AreaChart,
   *   strictly filtered for the currently selected product.
   *
   * Rules enforced:
   *   - Completely excludes records from other products.
   *   - Handles both populated ({ _id: "..." }) and raw ObjectId product references.
   *   - Arranges entries in chronological order (oldest to newest) from left to right.
   *   - X-axis displays historical timestamps; Y-axis displays Base Price & Recommended Price.
   */
  const priceTrendChartData = useMemo(() => {
    if (!selectedChartProductId) return [];

    // 1. Strict filter: only include records that belong to the selected product
    const productSpecificHistory = history.filter((entry) => {
      const entryProdId =
        typeof entry.productId === 'object' && entry.productId !== null
          ? entry.productId._id
          : entry.productId;
      return String(entryProdId) === String(selectedChartProductId);
    });

    // 2. Sort chronologically (oldest first) so timeline flows from left to right
    const chronologicalHistory = [...productSpecificHistory].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    // 3. Format entries for Recharts with timestamp labels
    return chronologicalHistory.map((entry, index) => {
      const dateObj = new Date(entry.createdAt);
      const formattedTimestamp = !isNaN(dateObj.getTime())
        ? dateObj.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : `Adj #${index + 1}`;

      return {
        timestamp: formattedTimestamp,
        fullTime: !isNaN(dateObj.getTime()) ? dateObj.toLocaleString() : '',
        basePrice: Number(entry.oldPrice || 0),
        recommendedPrice: Number(entry.recommendedPrice || 0),
        reason: entry.reason || 'Dynamic Adjustment',
      };
    });
  }, [history, selectedChartProductId]);

  /**
   * Purpose:
   *   Prepares inventory distribution data for the Recharts BarChart.
   *   Categorizes products into Low Stock (<=10), Normal (11-99), and High Stock (>=100).
   */
  const stockDistributionData = useMemo(() => {
    let low = 0;
    let normal = 0;
    let high = 0;

    inventory.forEach((item) => {
      if (item.stockStatus === 'LOW_STOCK') low++;
      else if (item.stockStatus === 'HIGH_STOCK') high++;
      else normal++;
    });

    return [
      { status: 'Low Stock (≤10)', count: low, color: '#EF4444' },
      { status: 'Normal (11-99)', count: normal, color: '#22C55E' },
      { status: 'High Stock (≥100)', count: high, color: '#F59E0B' },
    ];
  }, [inventory]);

  /**
   * Computes real-time telemetry for each product (latest recommended price,
   * stock status, and competitor average) for the Active Focus SKU card
   * and interactive 3D Perspective SKU Selector.
   */
  const skuCardsData = useMemo(() => {
    return products.map((prod) => {
      const pid = String(prod._id);
      const invRecord = inventory.find((item) => {
        const invPid = typeof item.productId === 'object' && item.productId !== null
          ? item.productId._id
          : item.productId;
        return String(invPid) === pid;
      });
      const prodCompetitors = competitors.filter((c) => {
        const cPid = typeof c.productId === 'object' && c.productId !== null
          ? c.productId._id
          : c.productId;
        return String(cPid) === pid;
      });
      const prodHistory = history
        .filter((h) => {
          const hPid = typeof h.productId === 'object' && h.productId !== null
            ? h.productId._id
            : h.productId;
          return String(hPid) === pid;
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const basePrice = Number(prod.currentPrice || 0);
      const latestRec = prodHistory.length > 0
        ? Number(prodHistory[0].recommendedPrice || basePrice)
        : basePrice;
      const pctDelta = basePrice > 0 ? ((latestRec - basePrice) / basePrice) * 100 : 0;
      const avgComp = prodCompetitors.length > 0
        ? prodCompetitors.reduce((sum, c) => sum + Number(c.competitorPrice || 0), 0) / prodCompetitors.length
        : null;

      return {
        ...prod,
        basePrice,
        latestRecommendedPrice: latestRec,
        pctDelta,
        hasHistory: prodHistory.length > 0,
        stockQty: invRecord?.stockQuantity ?? null,
        stockStatus: invRecord?.stockStatus || 'NORMAL_STOCK',
        avgCompetitorPrice: avgComp,
        competitorCount: prodCompetitors.length,
      };
    });
  }, [products, inventory, competitors, history]);

  const activeFocusSku = useMemo(() => {
    if (skuCardsData.length === 0) return null;
    return skuCardsData.find((p) => String(p._id) === String(selectedChartProductId)) || skuCardsData[0];
  }, [skuCardsData, selectedChartProductId]);

  const selectedSkuIdx = useMemo(() => {
    if (!activeFocusSku) return 0;
    const idx = skuCardsData.findIndex((p) => String(p._id) === String(activeFocusSku._id));
    return idx >= 0 ? idx : 0;
  }, [skuCardsData, activeFocusSku]);

  return (
    <Box>
      {/* ── Page Header with Quick Demo Callout ──────────────────────────────── */}
      <PageHeader
        title="Executive Analytics Dashboard"
        subtitle="Live telemetry and market intelligence across products, warehouse stock, and dynamic pricing decisions."
        action={
          <Button
            variant="contained"
            color="primary"
            startIcon={<BoltRoundedIcon />}
            endIcon={<ArrowForwardRoundedIcon />}
            onClick={() => navigate('/pricing')}
            sx={{ px: 2.5, py: 1, fontWeight: 700 }}
          >
            Launch Pricing Engine
          </Button>
        }
      />

      {/* ── Active Focus SKU & Dynamic Pricing Overview (3D Card) ────────────── */}
      {!loading && activeFocusSku && (
        <Grid container spacing={3} alignItems="stretch" sx={{ mb: 3.5 }}>
          <Grid item xs={12} md={7}>
            <Card sx={{ height: '100%', borderRadius: 3, border: `1px solid ${OLIVE_TOKENS.border}`, backgroundColor: '#FFFFFF' }}>
              <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <Box>
                  <Box
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 1,
                      px: 1.5,
                      py: 0.5,
                      borderRadius: 10,
                      backgroundColor: OLIVE_TOKENS.surfaceSubtle,
                      border: `1px solid ${OLIVE_TOKENS.border}`,
                      color: OLIVE_TOKENS.secondary,
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      mb: 1.5,
                    }}
                  >
                    Dynamic Pricing Overview • Live Telemetry
                  </Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', letterSpacing: '-0.02em', mb: 1 }}>
                    Real-Time Margin &amp; Elasticity Command
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 560, mb: 2 }}>
                    Select any SKU below to synchronize the Dynamic Price Adjustments trend chart and inspect inventory scarcity and competitor market positioning.
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                  <Button
                    variant="contained"
                    color="primary"
                    size="small"
                    startIcon={<BoltRoundedIcon />}
                    onClick={() => navigate('/pricing')}
                  >
                    Run AI Price Simulation
                  </Button>
                  <Chip
                    label={`${metrics.totalProducts} Active SKUs • ${metrics.trackedCompetitors} Competitor Feeds`}
                    size="small"
                    sx={{ backgroundColor: OLIVE_TOKENS.surfaceSubtle, color: OLIVE_TOKENS.textPrimary, fontWeight: 600 }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={5}>
            <Tilt3DCard maxTilt={6} sx={{ height: '100%', borderRadius: 3, border: `1.5px solid ${OLIVE_TOKENS.primary}`, backgroundColor: '#FFFFFF' }}>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography variant="overline" sx={{ color: 'text.secondary', fontWeight: 700 }}>
                    Active Focus SKU
                  </Typography>
                  <Chip
                    label={
                      activeFocusSku.hasHistory
                        ? `${activeFocusSku.pctDelta > 0 ? '+' : ''}${activeFocusSku.pctDelta.toFixed(1)}% AI Lift`
                        : 'Catalog Base'
                    }
                    size="small"
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.72rem',
                      backgroundColor: activeFocusSku.pctDelta > 0
                        ? '#DCFCE7'
                        : activeFocusSku.pctDelta < 0
                        ? '#FEE2E2'
                        : OLIVE_TOKENS.surfaceSubtle,
                      color: activeFocusSku.pctDelta > 0
                        ? '#166534'
                        : activeFocusSku.pctDelta < 0
                        ? '#B91C1C'
                        : OLIVE_TOKENS.secondary,
                    }}
                  />
                </Box>

                <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary', mb: 0.5 }}>
                  {activeFocusSku.productName}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    {activeFocusSku.category}
                  </Typography>
                  {activeFocusSku.stockQty !== null && (
                    <>
                      <Typography variant="caption" sx={{ color: 'text.disabled' }}>•</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                        Stock: {activeFocusSku.stockQty} units
                      </Typography>
                      <StatusBadge status={activeFocusSku.stockStatus} />
                    </>
                  )}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 2 }}>
                  <Typography variant="h3" sx={{ fontWeight: 900, color: OLIVE_TOKENS.secondary, fontVariantNumeric: 'tabular-nums' }}>
                    ₹{activeFocusSku.latestRecommendedPrice.toFixed(2)}
                  </Typography>
                  {activeFocusSku.hasHistory && activeFocusSku.latestRecommendedPrice !== activeFocusSku.basePrice && (
                    <Typography variant="body2" sx={{ color: 'text.disabled', textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{activeFocusSku.basePrice.toFixed(2)}
                    </Typography>
                  )}
                </Box>

                <Box
                  sx={{
                    pt: 1.5,
                    borderTop: `1px solid ${OLIVE_TOKENS.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    Competitor Avg:{' '}
                    <strong style={{ color: OLIVE_TOKENS.textPrimary }}>
                      {activeFocusSku.avgCompetitorPrice !== null
                        ? `₹${activeFocusSku.avgCompetitorPrice.toFixed(2)}`
                        : 'No feeds'}
                    </strong>
                  </Typography>
                  <Typography variant="caption" sx={{ color: OLIVE_TOKENS.primary, fontWeight: 700 }}>
                    Rule Engine Synced
                  </Typography>
                </Box>
              </CardContent>
            </Tilt3DCard>
          </Grid>
        </Grid>
      )}

      {/* ── 4 Top KPI StatCards ──────────────────────────────────────────────── */}
      <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
        {/* Total Products */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Catalog Products"
            value={metrics.totalProducts}
            subtitle="Managed in system"
            icon={<StorefrontRoundedIcon />}
            color="primary"
            loading={loading}
          />
        </Grid>

        {/* Low Stock Alerts */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Low Stock Scarcity Alerts"
            value={metrics.lowStockAlerts}
            subtitle="Triggers +10% Surge Rule"
            icon={<ProductionQuantityLimitsRoundedIcon />}
            color={metrics.lowStockAlerts > 0 ? 'error' : 'success'}
            loading={loading}
          />
        </Grid>

        {/* Total Price Adjustments Logged */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Price Adjustments Run"
            value={metrics.totalAdjustments}
            subtitle="AI Rationale Logged"
            icon={<AutoGraphRoundedIcon />}
            color="info"
            loading={loading}
          />
        </Grid>

        {/* Competitor Feeds */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Competitor Feeds Monitored"
            value={metrics.trackedCompetitors}
            subtitle="Amazon, Flipkart, etc."
            icon={<CompareArrowsRoundedIcon />}
            color="warning"
            loading={loading}
          />
        </Grid>
      </Grid>

      {/* ── 3D Perspective SKU Selector (Syncs Price Trend Chart & Focus SKU) ── */}
      {!loading && skuCardsData.length > 0 && (
        <Card sx={{ mb: 4, borderRadius: 3, border: `1px solid ${OLIVE_TOKENS.border}`, backgroundColor: '#FFFFFF' }}>
          <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.primary' }}>
                3D Perspective SKU Selector
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                Click any SKU card to inspect its price trend &amp; focus telemetry
              </Typography>
            </Box>

            <Box
              sx={{
                perspective: '1100px',
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: `repeat(${Math.min(skuCardsData.length, 5)}, 1fr)` },
                gap: 1.75,
              }}
            >
              {skuCardsData.slice(0, 5).map((item, idx) => {
                const isSelected = String(item._id) === String(activeFocusSku?._id);
                const tiltTransform = !motionEnabled
                  ? 'none'
                  : isSelected
                  ? 'translateZ(14px) scale(1.02)'
                  : idx < selectedSkuIdx
                  ? 'rotateY(6deg) scale(0.97)'
                  : 'rotateY(-6deg) scale(0.97)';

                return (
                  <Box
                    key={item._id}
                    component="button"
                    type="button"
                    onClick={() => setSelectedChartProductId(item._id)}
                    sx={{
                      textAlign: 'left',
                      p: 2,
                      borderRadius: 2.5,
                      border: `1.5px solid ${isSelected ? OLIVE_TOKENS.primary : OLIVE_TOKENS.border}`,
                      backgroundColor: isSelected ? OLIVE_TOKENS.primary : OLIVE_TOKENS.surfaceSubtle,
                      color: isSelected ? '#FFFFFF' : OLIVE_TOKENS.textPrimary,
                      transform: tiltTransform,
                      transition: 'all 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
                      cursor: 'pointer',
                      boxShadow: isSelected ? '0 8px 20px rgba(40, 92, 53, 0.22)' : 'none',
                      '&:hover': {
                        borderColor: OLIVE_TOKENS.secondary,
                      },
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: '0.8125rem',
                        fontWeight: 700,
                        color: isSelected ? '#FFFFFF' : OLIVE_TOKENS.textPrimary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.productName}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.875rem',
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                        mt: 0.5,
                        color: isSelected ? '#FFFFFF' : OLIVE_TOKENS.secondary,
                      }}
                    >
                      ₹{item.latestRecommendedPrice.toFixed(2)}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        mt: 0.75,
                        color: isSelected
                          ? 'rgba(255,255,255,0.9)'
                          : item.pctDelta > 0
                          ? '#166534'
                          : item.pctDelta < 0
                          ? '#B91C1C'
                          : OLIVE_TOKENS.textSecondary,
                      }}
                    >
                      {item.hasHistory
                        ? `${item.pctDelta > 0 ? '+' : ''}${item.pctDelta.toFixed(1)}% vs base`
                        : 'Base catalog'}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </CardContent>
        </Card>
      )}

      {/* ── Recharts Visualizations (Grid Layout) ────────────────────────────── */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* Chart 1: Product-Specific Dynamic Price Adjustments */}
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%', borderRadius: 3, border: `1px solid ${OLIVE_TOKENS.border}` }}>
            <CardContent sx={{ p: 3 }}>
              {/* Chart Header + Product Dropdown Selector */}
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: { xs: 'flex-start', sm: 'center' },
                  justifyContent: 'space-between',
                  gap: 2,
                  mb: 2,
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    Dynamic Price Adjustments
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Historical trend of Base Catalog Price vs. AI Recommended Price
                  </Typography>
                </Box>

                {/* Product Selection Dropdown */}
                {products.length > 0 && (
                  <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}>
                    <InputLabel id="chart-product-select-label">Select Product</InputLabel>
                    <Select
                      labelId="chart-product-select-label"
                      value={selectedChartProductId}
                      label="Select Product"
                      onChange={(e) => setSelectedChartProductId(e.target.value)}
                    >
                      {products.map((prod) => (
                        <MenuItem key={prod._id} value={prod._id}>
                          {prod.productName}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              </Box>

              {loading ? (
                <LoadingState rows={4} cols={3} />
              ) : products.length === 0 ? (
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    No products available in the catalog.
                  </Typography>
                </Box>
              ) : priceTrendChartData.length === 0 ? (
                /* Empty state specific to the selected product */
                <Box
                  sx={{
                    py: 6,
                    px: 3,
                    textAlign: 'center',
                    backgroundColor: OLIVE_TOKENS.surfaceSubtle,
                    borderRadius: 2,
                    border: `1px dashed ${OLIVE_TOKENS.border}`,
                    my: 1,
                  }}
                >
                  <Typography variant="body2" sx={{ color: 'text.primary', fontWeight: 600, mb: 0.5 }}>
                    No price adjustments recorded yet for "{selectedProduct?.productName || 'this product'}".
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2 }}>
                    Base Catalog Price: ₹{Number(selectedProduct?.currentPrice || 0).toFixed(2)}. Run a recommendation in the Pricing Engine to begin tracking historical adjustments.
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<BoltRoundedIcon />}
                    onClick={() => navigate('/pricing')}
                  >
                    Run Pricing for this Product
                  </Button>
                </Box>
              ) : (
                /* Recharts Area Chart displaying isolated history for the selected product */
                <Box sx={{ width: '100%', height: 260, mt: 2 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={priceTrendChartData}
                      margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="colorRec" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#667744" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#667744" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="colorBase" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7A826E" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#7A826E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EADB" />
                      {/* X-Axis: Historical Timestamps */}
                      <XAxis dataKey="timestamp" stroke="#6E7464" fontSize={11} />
                      {/* Y-Axis: Currency Price in ₹ */}
                      <YAxis stroke="#6E7464" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                      <RechartsTooltip
                        formatter={(value, name) => [
                          `₹${Number(value).toFixed(2)}`,
                          name === 'basePrice' ? 'Base Catalog Price' : 'AI Recommended Price',
                        ]}
                        labelFormatter={(label, payload) => {
                          const full = payload?.[0]?.payload?.fullTime;
                          return full ? `${label} (${full})` : label;
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      {/* Line 1: Base Catalog Price */}
                      <Area
                        type="monotone"
                        dataKey="basePrice"
                        name="Base Catalog Price"
                        stroke="#7A826E"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorBase)"
                      />
                      {/* Line 2: AI Recommended Price */}
                      <Area
                        type="monotone"
                        dataKey="recommendedPrice"
                        name="AI Recommended Price"
                        stroke="#667744"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorRec)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Chart 2: Inventory Health Distribution */}
        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%', borderRadius: 3, border: `1px solid ${OLIVE_TOKENS.border}` }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    Warehouse Stock Health
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Rule Trigger Breakdown (Scarcity vs Normal vs Surplus)
                  </Typography>
                </Box>
                <Chip
                  label="Inventory"
                  size="small"
                  sx={{ fontWeight: 700, fontSize: '0.7rem', backgroundColor: OLIVE_TOKENS.surfaceSubtle, color: OLIVE_TOKENS.secondary }}
                />
              </Box>

              {loading ? (
                <LoadingState rows={4} cols={2} />
              ) : inventory.length === 0 ? (
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    No inventory records found.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ width: '100%', height: 260, mt: 2 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stockDistributionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EADB" />
                      <XAxis dataKey="status" stroke="#6E7464" fontSize={11} />
                      <YAxis stroke="#6E7464" fontSize={11} allowDecimals={false} />
                      <RechartsTooltip />
                      <Bar dataKey="count" name="Products" radius={[6, 6, 0, 0]}>
                        {stockDistributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ── Recent Price Adjustments Audit Table ─────────────────────────────── */}
      <Card sx={{ borderRadius: 3, border: `1px solid ${OLIVE_TOKENS.border}`, mb: 4 }}>
        <CardContent sx={{ p: 3 }}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              justifyContent: 'space-between',
              alignItems: { xs: 'flex-start', sm: 'center' },
              gap: 1.5,
              mb: 2.5,
            }}
          >
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                Recent Price Adjustments Audit Trail
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Chronological log of dynamic pricing recommendations persisted in MongoDB:
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              endIcon={<ArrowForwardRoundedIcon />}
              onClick={() => navigate('/pricing')}
            >
              Test New Calculation
            </Button>
          </Box>

          {loading ? (
            <LoadingState rows={4} cols={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchDashboardData} />
          ) : history.length === 0 ? (
            <EmptyState
              icon={<AutoGraphRoundedIcon />}
              title="No Price Adjustments Logged Yet"
              message="The audit trail is currently empty. Run a calculation on the Pricing Recommendation page to generate your first log."
              action={
                <Button variant="contained" onClick={() => navigate('/pricing')}>
                  Go to Pricing Engine
                </Button>
              }
            />
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Product Name</TableCell>
                    <TableCell>Catalog Base Price</TableCell>
                    <TableCell>Recommended Price</TableCell>
                    <TableCell>Adjustment Reason</TableCell>
                    <TableCell>Timestamp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {history.slice(0, 6).map((record) => {
                    const product = record.productId || {};
                    const oldP = Number(record.oldPrice || 0);
                    const newP = Number(record.recommendedPrice || 0);
                    const diff = Number((newP - oldP).toFixed(2));
                    const isIncrease = diff > 0;
                    const isDecrease = diff < 0;

                    return (
                      <TableRow key={record._id} hover>
                        {/* Product Info */}
                        <TableCell>
                          <Typography sx={{ fontWeight: 600, color: 'text.primary', fontSize: '0.9375rem' }}>
                            {product.productName || 'Unassigned Product'}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {product.category || 'General'}
                          </Typography>
                        </TableCell>

                        {/* Old Base Price */}
                        <TableCell>
                          <Typography sx={{ fontWeight: 600, color: 'text.secondary' }}>
                            ₹{oldP.toFixed(2)}
                          </Typography>
                        </TableCell>

                        {/* Recommended Price + Diff Chip */}
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography sx={{ fontWeight: 800, color: 'text.primary' }}>
                              ₹{newP.toFixed(2)}
                            </Typography>
                            <Chip
                              label={isIncrease ? `+₹${diff}` : isDecrease ? `₹${diff}` : '₹0.00'}
                              size="small"
                              sx={{
                                fontWeight: 700,
                                fontSize: '0.7rem',
                                backgroundColor: isIncrease ? '#DCFCE7' : isDecrease ? '#FEE2E2' : '#F1F5F9',
                                color: isIncrease ? '#166534' : isDecrease ? '#B91C1C' : 'text.secondary',
                              }}
                            />
                          </Box>
                        </TableCell>

                        {/* Reason Summary with AI tooltip */}
                        <TableCell>
                          <Tooltip title={record.aiExplanation || 'AI Explanation logged'} arrow>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 500,
                                color: 'text.primary',
                                maxWidth: 280,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                cursor: 'help',
                              }}
                            >
                              {record.reason}
                            </Typography>
                          </Tooltip>
                        </TableCell>

                        {/* Timestamp */}
                        <TableCell>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {new Date(record.createdAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
