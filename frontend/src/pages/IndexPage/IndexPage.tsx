import type { FC } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from '@mui/material';
import type { AlertColor } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { useAuth } from '@/auth/AuthContext.tsx';
import { DonutMini } from '@/components/charts/DonutMini.tsx';
import { SparklineArea } from '@/components/charts/SparklineArea.tsx';
import { StackedBars } from '@/components/charts/StackedBars.tsx';
import { Page } from '@/components/Page.tsx';
import { fetchDashboardData, updateMahallaStatus } from './api';
import type { DashboardAlertItem, DashboardData } from './types';

function formatDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString();
}

function formatInteger(value: number): string {
  return value.toLocaleString('en-US');
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString('en-US')}`;
}

function percentDelta(current: number, previous: number): number {
  if (previous <= 0) return 0;
  return ((current - previous) / previous) * 100;
}

function toSeverity(value: DashboardAlertItem['severity']): AlertColor {
  if (value === 'critical') return 'error';
  if (value === 'warning') return 'warning';
  return 'info';
}

function safePercent(voted: number, total: number): string {
  if (total <= 0) return '0%';
  return `${((voted / total) * 100).toFixed(1)}%`;
}

function KpiCard({
  title,
  value,
  delta,
  helper,
  accent = false,
  color = '#22c55e',
}: {
  title: string;
  value: string;
  delta: string;
  helper: string;
  accent?: boolean;
  color?: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.4, sm: 2 },
        borderRadius: { xs: 2.4, sm: 3 },
        border: accent ? 'none' : '1px solid',
        borderColor: 'divider',
        color: accent ? '#ffffff' : 'text.primary',
        bgcolor: accent ? '#1f9cf0' : 'background.paper',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.9}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: { xs: 18, sm: 20 } }}>
          {title}
        </Typography>
        <IconButton
          size="small"
          sx={{
            border: '1px solid',
            borderColor: accent ? 'rgba(255,255,255,0.28)' : 'divider',
            color: 'inherit',
            width: { xs: 24, sm: 28 },
            height: { xs: 24, sm: 28 },
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          ::
        </IconButton>
      </Stack>

      <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.8, fontSize: { xs: 40, sm: 46 } }}>
        {value}
      </Typography>

      <Stack direction="row" spacing={0.6} alignItems="center" sx={{ flexWrap: 'wrap' }}>
        <Chip
          size="small"
          label={delta}
          sx={{
            height: 20,
            fontWeight: 700,
            bgcolor: accent ? 'rgba(255,255,255,0.2)' : `${color}1c`,
            color: accent ? '#ffffff' : color,
            borderRadius: 2,
          }}
        />
        <Typography
          variant="caption"
          sx={{ color: accent ? 'rgba(255,255,255,0.86)' : 'text.secondary', fontSize: { xs: 11, sm: 12 } }}
        >
          {helper}
        </Typography>
      </Stack>
    </Paper>
  );
}

export const IndexPage: FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { user, authorizedFetch } = useAuth();

  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    data: DashboardData | null;
  }>({ loading: true, error: null, data: null });

  const [mahallaAction, setMahallaAction] = useState<{ loadingId: string | null; message: string | null }>({
    loadingId: null,
    message: null,
  });

  useEffect(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    fetchDashboardData(authorizedFetch)
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Dashboard yuklashda xatolik';
        setState({ loading: false, error: message, data: null });
      });
  }, [authorizedFetch]);

  const onToggleMahalla = async (applicationId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    setMahallaAction({ loadingId: applicationId, message: null });

    try {
      await updateMahallaStatus(authorizedFetch, applicationId, nextStatus);
      setState((prev) => {
        if (!prev.data) return prev;

        const mahallalarTop = prev.data.mahallalar_top.map((item) =>
          item.application_id === applicationId ? { ...item, is_active: nextStatus } : item,
        );
        const activeDelta = nextStatus ? 1 : -1;
        const nextActive = Math.max(0, prev.data.overview.apps_active + activeDelta);
        const nextInactive = Math.max(0, prev.data.overview.apps_total - nextActive);

        return {
          ...prev,
          data: {
            ...prev.data,
            mahallalar_top: mahallalarTop,
            overview: {
              ...prev.data.overview,
              apps_active: nextActive,
              apps_inactive: nextInactive,
            },
          },
        };
      });
      setMahallaAction({
        loadingId: null,
        message: nextStatus ? 'Mahalla faol qilindi' : "Mahalla o'chirildi",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Statusni yangilab bo'lmadi";
      setMahallaAction({ loadingId: null, message });
    }
  };

  const dashboard = state.data;

  const kpis = useMemo(() => {
    if (!dashboard) return [];

    const voteDelta = percentDelta(dashboard.overview.today.total, dashboard.overview.yesterday.total);
    const paidDelta = percentDelta(dashboard.finance.paid_today, dashboard.finance.avg_withdraw_7d);

    return [
      {
        title: 'Total Users',
        value: formatInteger(dashboard.overview.users_count),
        delta: `${dashboard.overview.users_today_count >= 0 ? '+' : ''}${dashboard.overview.users_today_count}`,
        helper: 'today growth',
        accent: true,
        color: '#22c55e',
      },
      {
        title: 'Votes Total',
        value: formatInteger(dashboard.overview.votes.total),
        delta: `${voteDelta >= 0 ? '+' : ''}${voteDelta.toFixed(1)}%`,
        helper: 'vs yesterday',
        color: voteDelta >= 0 ? '#22c55e' : '#ef4444',
      },
      {
        title: 'Pending Liability',
        value: formatMoney(dashboard.finance.pending_liability_estimate),
        delta: `${safePercent(dashboard.overview.votes.pending, dashboard.overview.votes.total)}`,
        helper: 'pending share',
        color: '#f59e0b',
      },
      {
        title: 'Paid Today',
        value: formatMoney(dashboard.finance.paid_today),
        delta: `${paidDelta >= 0 ? '+' : ''}${paidDelta.toFixed(1)}%`,
        helper: 'vs 7d average',
        color: paidDelta >= 0 ? '#22c55e' : '#ef4444',
      },
    ];
  }, [dashboard]);

  const voteTrend = (dashboard?.trends.votes_14d ?? []).map((item) => ({
    label: item.date.slice(5),
    value: item.total,
  }));

  const payoutsTrend = (dashboard?.trends.payouts_14d ?? []).map((item) => ({
    label: item.date.slice(5),
    value: item.sum,
  }));

  const breakdownTrend = (dashboard?.trends.votes_14d ?? []).slice(-7).map((item) => ({
    label: item.date.slice(5),
    first: item.voted,
    second: item.pending,
    third: item.deleted,
  }));

  return (
    <Page>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.4, sm: 2.4 },
          borderRadius: { xs: 3, sm: 4 },
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          backgroundImage:
            theme.palette.mode === 'dark'
              ? 'linear-gradient(130deg, rgba(31,156,240,0.16), rgba(19,33,57,0.9))'
              : 'linear-gradient(130deg, rgba(31,156,240,0.14), rgba(255,255,255,0.92))',
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'flex-start', md: 'center' }} justifyContent="space-between" spacing={1.2}>
          <Box>
            <Typography variant="h4" sx={{ fontSize: { xs: 22, sm: 36 }, lineHeight: 1.15, mb: 0.5 }}>
              Welcome back, {user?.first_name || user?.username || 'Admin'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              KPI, trend va operatsion signalar bir joyda.
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            <Button variant="contained" onClick={() => navigate('/apps')} fullWidth={isMobile}>
              Mahallalarni boshqarish
            </Button>
            <Button variant="outlined" onClick={() => navigate('/withdraws')} fullWidth={isMobile}>
              Withdraws
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {state.error && <Alert severity="error">{state.error}</Alert>}
      {mahallaAction.message && <Alert severity="info">{mahallaAction.message}</Alert>}

      {state.loading && (
        <Paper elevation={0} sx={{ p: { xs: 1.6, sm: 2.3 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="body2">Dashboard yuklanmoqda...</Typography>
          </Stack>
        </Paper>
      )}

      {!state.loading && dashboard && (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
              gap: 1.2,
            }}
          >
            {kpis.map((card) => (
              <Box key={card.title} sx={{ minWidth: 0 }}>
                <KpiCard
                  title={card.title}
                  value={card.value}
                  delta={card.delta}
                  helper={card.helper}
                  accent={card.accent}
                  color={card.color}
                />
              </Box>
            ))}
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '1.7fr 1fr' },
              gap: 1.35,
            }}
          >
            <Paper elevation={0} sx={{ p: { xs: 1.35, sm: 2.1 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.3}>
                <Typography variant="h5" sx={{ fontSize: { xs: 24, sm: 34 } }}>
                  Performance Overview
                </Typography>
                <Stack direction="row" spacing={0.8} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <Chip label="Last 14 Days" />
                  <Chip label="More" />
                </Stack>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.1} mb={1.3} alignItems={{ sm: 'center' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Total Revenue
                  </Typography>
                  <Typography variant="h4">{formatMoney(dashboard.finance.paid_total_30d)}</Typography>
                </Box>
                <Chip label={`${safePercent(dashboard.overview.votes.voted, dashboard.overview.votes.total)} voted`} color="success" />
                <Chip label={`${safePercent(dashboard.overview.votes.pending, dashboard.overview.votes.total)} pending`} color="warning" />
              </Stack>
              <SparklineArea title="14 kunlik total trend" points={voteTrend} color="#1f9cf0" />
            </Paper>

            <Paper elevation={0} sx={{ p: { xs: 1.35, sm: 2.1 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.3}>
                <Typography variant="h5" sx={{ fontSize: { xs: 24, sm: 34 } }}>
                  Customers Activity
                </Typography>
                <Chip label="Insights" />
              </Stack>
              <DonutMini
                title="Segment taqsimoti"
                centerLabel="100%"
                segments={[
                  { label: 'Voted', value: dashboard.overview.votes.voted, color: '#1f9cf0' },
                  { label: 'Pending', value: dashboard.overview.votes.pending, color: '#f5a623' },
                  { label: 'Deleted', value: dashboard.overview.votes.deleted, color: '#d12eff' },
                  { label: 'Apps active', value: dashboard.overview.apps_active, color: '#80bd5d' },
                ]}
              />
            </Paper>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1.4fr 1fr' }, gap: 1.35 }}>
            <Paper elevation={0} sx={{ p: { xs: 1.35, sm: 2.1 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.3}>
                <Typography variant="h5" sx={{ fontSize: { xs: 24, sm: 34 } }}>
                  So'nggi 7 kun breakdown
                </Typography>
                <Chip label={`${dashboard.overview.votes.total} ta`} />
              </Stack>
              <StackedBars
                title="voted / pending / deleted"
                points={breakdownTrend}
                firstColor="#1f9cf0"
                secondColor="#f5a623"
                thirdColor="#d12eff"
              />
            </Paper>

            <Paper elevation={0} sx={{ p: { xs: 1.35, sm: 2.1 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.3}>
                <Typography variant="h5" sx={{ fontSize: { xs: 24, sm: 34 } }}>
                  Alerts
                </Typography>
                <Chip label={`${dashboard.alerts.length}`} />
              </Stack>
              <Stack spacing={0.9}>
                {dashboard.alerts.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    Hozircha signal yo'q.
                  </Typography>
                )}
                {dashboard.alerts.map((item) => (
                  <Alert key={item.code} severity={toSeverity(item.severity)} sx={{ borderRadius: 2.2 }}>
                    <strong>{item.title}</strong> - {item.description}
                  </Alert>
                ))}
              </Stack>
            </Paper>
          </Box>

          <Paper elevation={0} sx={{ p: { xs: 1.35, sm: 2.1 }, borderRadius: { xs: 2.8, sm: 4 }, border: '1px solid', borderColor: 'divider' }}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              spacing={1}
              alignItems={{ xs: 'flex-start', md: 'center' }}
              mb={1.4}
            >
              <Box>
                <Typography variant="h5" sx={{ fontSize: { xs: 24, sm: 32 } }}>
                  Mahallalar Data Table
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Status, konversiya va kunlik monitoring.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button variant="outlined" onClick={() => navigate('/apps')}>
                  Filter
                </Button>
                <Button variant="outlined" onClick={() => navigate('/apps')}>
                  Export
                </Button>
              </Stack>
            </Stack>

            <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: { xs: 2.3, sm: 3 }, overflowX: 'auto' }}>
              <Table size={isMobile ? 'small' : 'medium'} sx={{ minWidth: 980 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Application ID</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell align="right">Jami</TableCell>
                    <TableCell align="right">Voted</TableCell>
                    <TableCell align="right">Pending</TableCell>
                    <TableCell align="right">Deleted</TableCell>
                    <TableCell align="right">Today</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {dashboard.mahallalar_top.map((item, idx) => (
                    <TableRow
                      key={item.application_id}
                      sx={{
                        '& td': {
                          bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover',
                        },
                      }}
                    >
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>{item.application_id}</TableCell>
                      <TableCell>{item.title}</TableCell>
                      <TableCell align="right">{item.total}</TableCell>
                      <TableCell align="right">{item.voted}</TableCell>
                      <TableCell align="right">{item.pending}</TableCell>
                      <TableCell align="right">{item.deleted}</TableCell>
                      <TableCell align="right">{item.today_total}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={item.is_active ? 'Faol' : 'Nofaol'}
                          sx={{
                            bgcolor: item.is_active ? 'rgba(128,189,93,0.2)' : 'rgba(245,166,35,0.2)',
                            color: item.is_active ? '#5b9b3a' : '#cc8a1e',
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          variant="contained"
                          color={item.is_active ? 'error' : 'success'}
                          size="small"
                          disabled={mahallaAction.loadingId === item.application_id}
                          onClick={() => void onToggleMahalla(item.application_id, item.is_active)}
                        >
                          {mahallaAction.loadingId === item.application_id ? 'Working' : item.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Stack spacing={0.8} mt={1.4}>
              <Typography variant="subtitle1">Recent activity</Typography>
              {(dashboard.activity ?? []).slice(0, 5).map((item, idx) => (
                <Paper
                  key={`${item.type}-${idx}`}
                  variant="outlined"
                  sx={{
                    px: 1.2,
                    py: 1,
                    borderRadius: { xs: 1.8, sm: 2.2 },
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Typography variant="body2">
                    <b>{item.title}</b> - {item.subtitle}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatDate(item.created_at)}
                  </Typography>
                </Paper>
              ))}
            </Stack>
          </Paper>

          <Paper elevation={0} sx={{ p: { xs: 1.3, sm: 1.8 }, borderRadius: { xs: 2.4, sm: 3 }, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                14 kunlik payout trend snapshot
              </Typography>
              <Typography variant="subtitle2">{formatMoney(dashboard.finance.paid_total_30d)} total payout</Typography>
            </Stack>
            <Box mt={1}>
              <SparklineArea title="Payout trend" points={payoutsTrend} color="#80bd5d" />
            </Box>
          </Paper>
        </>
      )}
    </Page>
  );
};
