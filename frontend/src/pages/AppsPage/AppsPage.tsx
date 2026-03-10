import type { FC } from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  TableContainer,
  Chip,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { triggerBrowserDownload } from '@/api/client';
import { SparklineArea } from '@/components/charts/SparklineArea.tsx';
import { StackedBars } from '@/components/charts/StackedBars.tsx';
import { useAuth } from '@/auth/AuthContext.tsx';
import { Page } from '@/components/Page.tsx';
import {
  createApp,
  exportAppNumbersDownload,
  exportAppNumbersToBot,
  fetchAppStats,
  fetchAppTimeseries,
  fetchApps,
  removeApp,
  updateAppStatus,
} from './api';
import type { AppItem, AppsListResponse, AppStatsResponse, AppTimeseriesPoint } from './types';

export const AppsPage: FC = () => {
  const { authorizedFetch } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [source, setSource] = useState('');

  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    data: AppsListResponse | null;
  }>({ loading: true, error: null, data: null });

  const [actionState, setActionState] = useState<{ loading: boolean; message: string | null }>({
    loading: false,
    message: null,
  });

  const [selectedStats, setSelectedStats] = useState<{
    appId: string;
    stats: AppStatsResponse;
    timeseries: AppTimeseriesPoint[];
  } | null>(null);

  const loadApps = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    fetchApps(authorizedFetch, page, pageSize)
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((err) => {
        const message = err instanceof Error ? err.message : "Mahallalarni yuklashda xatolik";
        setState({ loading: false, error: message, data: null });
      });
  }, [authorizedFetch, page, pageSize]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const onAddApp = async () => {
    if (!source.trim()) return;
    setActionState({ loading: true, message: null });

    try {
      await createApp(authorizedFetch, source);
      setSource('');
      setActionState({ loading: false, message: "Mahalla qo'shildi" });
      loadApps();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Mahalla qo'shishda xatolik";
      setActionState({ loading: false, message });
    }
  };

  const onToggleApp = async (item: AppItem, checked: boolean) => {
    setActionState({ loading: true, message: null });
    try {
      await updateAppStatus(authorizedFetch, item.application_id, checked);
      setActionState({ loading: false, message: 'Status yangilandi' });
      loadApps();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Status yangilashda xatolik';
      setActionState({ loading: false, message });
    }
  };

  const onDeleteApp = async (item: AppItem) => {
    const ok = window.confirm(`Mahalla o'chirilsinmi?\n${item.application_id}`);
    if (!ok) return;

    setActionState({ loading: true, message: null });
    try {
      await removeApp(authorizedFetch, item.application_id);
      setActionState({ loading: false, message: "Mahalla o'chirildi" });
      loadApps();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'O`chirishda xatolik';
      setActionState({ loading: false, message });
    }
  };

  const onLoadStats = async (item: AppItem) => {
    setActionState({ loading: true, message: null });
    try {
      const [stats, timeseries] = await Promise.all([
        fetchAppStats(authorizedFetch, item.application_id),
        fetchAppTimeseries(authorizedFetch, item.application_id, 14),
      ]);
      setSelectedStats({ appId: item.application_id, stats, timeseries });
      setActionState({ loading: false, message: 'Stats yuklandi' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stats xatosi';
      setActionState({ loading: false, message });
    }
  };

  const onExportNumbers = async (item: AppItem, delivery: 'download' | 'bot') => {
    setActionState({ loading: true, message: null });

    try {
      if (delivery === 'download') {
        const { blob, filename } = await exportAppNumbersDownload(authorizedFetch, item.application_id);
        triggerBrowserDownload(blob, filename || `numbers_${item.application_id}.csv`);
        setActionState({ loading: false, message: 'Numbers export yuklab olindi' });
      } else {
        const response = await exportAppNumbersToBot(authorizedFetch, item.application_id);
        setActionState({ loading: false, message: response.detail || 'Fayl botga yuborildi' });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export xatosi';
      setActionState({ loading: false, message });
    }
  };

  const selectedTrend = (selectedStats?.timeseries ?? []).map((point) => ({
    label: point.date.slice(5),
    value: point.total,
  }));

  const selectedBreakdown = (selectedStats?.timeseries ?? []).slice(-7).map((point) => ({
    label: point.date.slice(5),
    first: point.voted,
    second: point.pending,
    third: point.deleted,
  }));

  const selectedTodayTotal = Number(selectedStats?.stats.stats.today.total ?? 0);
  const selectedYesterdayTotal = Number(selectedStats?.stats.stats.yesterday.total ?? 0);
  const selectedTotal = Number(selectedStats?.stats.stats.total ?? 0);
  const selectedVoted = Number(selectedStats?.stats.stats.total_voted ?? 0);
  const selectedDeleted = Number(selectedStats?.stats.stats.deleted_count ?? 0);
  const selectedConversion = selectedTotal > 0 ? ((selectedVoted / selectedTotal) * 100).toFixed(1) : '0.0';
  const selectedDeletedShare = selectedTotal > 0 ? ((selectedDeleted / selectedTotal) * 100).toFixed(1) : '0.0';
  const selectedDayDelta =
    selectedYesterdayTotal > 0
      ? `${(((selectedTodayTotal - selectedYesterdayTotal) / selectedYesterdayTotal) * 100).toFixed(1)}%`
      : selectedTodayTotal > 0
        ? '+100.0%'
        : '0.0%';

  return (
    <Page>
      <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
        <Stack spacing={1.4}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 750 }}>
                Mahallalar
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Mahallalarni qo'shish, status, stats va export.
              </Typography>
            </Box>
            <Chip label={`Jami: ${state.data?.total ?? 0}`} size="small" />
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              size="small"
              fullWidth
              label="Initiative URL yoki UUID"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <Button
              variant="contained"
              sx={{ minWidth: { sm: 130 } }}
              disabled={actionState.loading}
              onClick={() => void onAddApp()}
            >
              Mahalla qo'shish
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {actionState.message && <Alert severity="info">{actionState.message}</Alert>}
      {state.error && <Alert severity="error">{state.error}</Alert>}
      {state.loading && <CircularProgress size={24} />}

      {!state.loading && state.data && (
        <>
          {isMobile ? (
            <Stack spacing={1.1}>
              {state.data.items.map((item) => (
                <Paper key={item.application_id} elevation={0} sx={{ p: 1.2, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
                  <Stack spacing={0.65}>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}><b>ID:</b> {item.application_id}</Typography>
                    <Typography variant="body2"><b>Title:</b> {item.title}</Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Switch
                        size="small"
                        checked={item.is_active}
                        onChange={(e) => void onToggleApp(item, e.target.checked)}
                        disabled={actionState.loading}
                      />
                      <Typography variant="body2">{item.is_active ? 'active' : 'inactive'}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" fullWidth variant="outlined" onClick={() => void onLoadStats(item)}>Stats</Button>
                      <Button size="small" fullWidth variant="outlined" color="error" onClick={() => void onDeleteApp(item)}>Delete</Button>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" fullWidth variant="outlined" onClick={() => void onExportNumbers(item, 'download')}>Export DL</Button>
                      <Button size="small" fullWidth variant="outlined" onClick={() => void onExportNumbers(item, 'bot')}>Export Bot</Button>
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          ) : (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 860 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Mahalla ID</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {state.data.items.map((item, idx) => (
                    <TableRow key={item.application_id} sx={{ '& td': { bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover' } }}>
                      <TableCell sx={{ maxWidth: 260, wordBreak: 'break-all' }}>{item.application_id}</TableCell>
                      <TableCell>{item.title}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Switch
                            size="small"
                            checked={item.is_active}
                            onChange={(e) => void onToggleApp(item, e.target.checked)}
                            disabled={actionState.loading}
                          />
                          <Typography variant="body2">{item.is_active ? 'active' : 'inactive'}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" rowGap={1}>
                          <Button size="small" variant="outlined" onClick={() => void onLoadStats(item)}>Stats</Button>
                          <Button size="small" variant="outlined" onClick={() => void onExportNumbers(item, 'download')}>Export DL</Button>
                          <Button size="small" variant="outlined" onClick={() => void onExportNumbers(item, 'bot')}>Export Bot</Button>
                          <Tooltip title="Mahallani o'chirish">
                            <Button size="small" color="error" variant="outlined" onClick={() => void onDeleteApp(item)}>
                              Delete
                            </Button>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {state.data.items.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Mahalla topilmadi.
            </Typography>
          )}

          <Paper elevation={0} sx={{ p: 1.2, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" rowGap={1}>
              <Button
                variant="outlined"
                size="small"
                disabled={page <= 1 || state.loading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Prev
              </Button>
              <Typography variant="body2">
                Page {state.data.page} / {state.data.total_pages}
              </Typography>
              <Button
                variant="outlined"
                size="small"
                disabled={page >= state.data.total_pages || state.loading}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </Button>
            </Stack>
          </Paper>
        </>
      )}

      {selectedStats && (
        <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Mahalla analytics
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
                  {selectedStats.appId}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Chip size="small" label={`Total ${selectedStats.stats.stats.total}`} />
                <Chip size="small" label={`Voted ${selectedStats.stats.stats.total_voted}`} color="success" />
                <Chip size="small" label={`Pending ${selectedStats.stats.stats.total_not_voted}`} color="info" />
                <Chip size="small" label={`Deleted ${selectedStats.stats.stats.deleted_count}`} color="warning" />
                <Chip size="small" label={`Conversion ${selectedConversion}%`} color="primary" />
                <Chip size="small" label={`Deleted share ${selectedDeletedShare}%`} color="warning" variant="outlined" />
              </Stack>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Chip size="small" label={`Today ${selectedTodayTotal}`} />
              <Chip size="small" label={`Yesterday ${selectedYesterdayTotal}`} />
              <Chip size="small" label={`Day-over-day ${selectedDayDelta}`} />
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1.2fr 1fr' }, gap: 1.25 }}>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                <SparklineArea title="14 kunlik total trend" points={selectedTrend} color="#0ea5e9" />
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                <StackedBars
                  title="So'nggi 7 kun breakdown"
                  points={selectedBreakdown}
                  firstColor="#22c55e"
                  secondColor="#0ea5e9"
                  thirdColor="#f97316"
                />
              </Paper>
            </Box>
          </Stack>
        </Paper>
      )}
    </Page>
  );
};
