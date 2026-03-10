import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { triggerBrowserDownload } from '@/api/client';
import { SparklineArea } from '@/components/charts/SparklineArea.tsx';
import { DonutMini } from '@/components/charts/DonutMini.tsx';
import { useAuth } from '@/auth/AuthContext.tsx';
import { Page } from '@/components/Page.tsx';
import { exportWithdrawsDownload, exportWithdrawsToBot, fetchWithdrawStats, fetchWithdraws } from './api';
import type { WithdrawStatsResponse, WithdrawsListResponse } from './types';

function formatDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString();
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString('en-US')}`;
}

function SummaryCard({
  title,
  value,
  deltaLabel,
  deltaPositive = true,
}: {
  title: string;
  value: string;
  deltaLabel: string;
  deltaPositive?: boolean;
}) {
  return (
    <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="h6" sx={{ fontSize: 34 }}>
        {title}
      </Typography>
      <Typography variant="h5" sx={{ mt: 1.1, mb: 0.9 }}>
        {value}
      </Typography>
      <Chip
        size="small"
        label={deltaLabel}
        sx={{
          bgcolor: deltaPositive ? 'rgba(128,189,93,0.2)' : 'rgba(239,68,68,0.2)',
          color: deltaPositive ? '#5f9c3f' : '#d44e4e',
        }}
      />
    </Paper>
  );
}

export const WithdrawsPage: FC = () => {
  const { authorizedFetch } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [userIdDraft, setUserIdDraft] = useState('');
  const [filters, setFilters] = useState<{ from?: string; to?: string; user_id?: number }>({});

  const [tableState, setTableState] = useState<{
    loading: boolean;
    error: string | null;
    data: WithdrawsListResponse | null;
  }>({ loading: true, error: null, data: null });

  const [statsState, setStatsState] = useState<{
    loading: boolean;
    error: string | null;
    data: WithdrawStatsResponse | null;
  }>({ loading: true, error: null, data: null });

  const [actionState, setActionState] = useState<{ loading: boolean; message: string | null }>({
    loading: false,
    message: null,
  });

  const loadData = useCallback(() => {
    setTableState((prev) => ({ ...prev, loading: true, error: null }));
    setStatsState((prev) => ({ ...prev, loading: true, error: null }));

    fetchWithdraws(authorizedFetch, page, pageSize, filters)
      .then((data) => setTableState({ loading: false, error: null, data }))
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Withdrawlarni yuklashda xatolik';
        setTableState({ loading: false, error: message, data: null });
      });

    fetchWithdrawStats(authorizedFetch, filters)
      .then((data) => setStatsState({ loading: false, error: null, data }))
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Withdraw stats yuklashda xatolik';
        setStatsState({ loading: false, error: message, data: null });
      });
  }, [authorizedFetch, page, pageSize, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onApplyFilters = () => {
    const next: { from?: string; to?: string; user_id?: number } = {};
    if (fromDate) next.from = fromDate;
    if (toDate) next.to = toDate;
    if (userIdDraft.trim()) {
      const userId = Number(userIdDraft.trim());
      if (Number.isFinite(userId) && userId > 0) next.user_id = Math.trunc(userId);
    }
    setPage(1);
    setFilters(next);
  };

  const onResetFilters = () => {
    setFromDate('');
    setToDate('');
    setUserIdDraft('');
    setPage(1);
    setFilters({});
  };

  const onExport = async (delivery: 'download' | 'bot') => {
    setActionState({ loading: true, message: null });
    try {
      if (delivery === 'download') {
        const { blob, filename } = await exportWithdrawsDownload(authorizedFetch, filters);
        triggerBrowserDownload(blob, filename || 'withdraws.csv');
        setActionState({ loading: false, message: 'Withdraws CSV yuklab olindi' });
      } else {
        const response = await exportWithdrawsToBot(authorizedFetch, filters);
        setActionState({ loading: false, message: response.detail || 'Fayl botga yuborildi' });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export xatosi';
      setActionState({ loading: false, message });
    }
  };

  const transactionPoints = useMemo(() => {
    const raw = tableState.data?.items ?? [];
    if (raw.length === 0) return [{ label: 'N/A', value: 0 }];
    return raw
      .slice()
      .reverse()
      .map((item, idx) => ({
        label: String(idx + 1),
        value: item.money,
      }));
  }, [tableState.data?.items]);

  const stats = statsState.data;

  return (
    <Page>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={1}>
        <Typography variant="h4" sx={{ fontSize: { xs: 32, sm: 42 } }}>
          Payment Details
        </Typography>
        <Chip label={`Total records: ${tableState.data?.total ?? 0}`} />
      </Stack>

      {actionState.message && <Alert severity="info">{actionState.message}</Alert>}
      {tableState.error && <Alert severity="error">{tableState.error}</Alert>}
      {statsState.error && <Alert severity="error">{statsState.error}</Alert>}

      <Box sx={{ overflowX: 'auto' }}>
        <Stack direction="row" spacing={1.2} sx={{ minWidth: { xs: 920, md: 0 } }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <SummaryCard
              title="Transaction"
              value={formatMoney(stats?.sum ?? 0)}
              deltaLabel={`${stats?.count ?? 0} ta withdraw`}
              deltaPositive
            />
          </Box>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <SummaryCard
              title="Total Sales"
              value={formatMoney((stats?.sum ?? 0) + (stats?.avg ?? 0))}
              deltaLabel={`${stats?.unique_users ?? 0} unique users`}
              deltaPositive
            />
          </Box>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <SummaryCard
              title="Total Payment"
              value={formatMoney(stats?.avg ?? 0)}
              deltaLabel={`${stats?.avg ? 'avg by user' : 'no data'}`}
              deltaPositive={(stats?.avg ?? 0) >= 0}
            />
          </Box>
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.45fr 0.75fr' }, gap: 1.3 }}>
        <Paper elevation={0} sx={{ p: 0, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1}
            alignItems={{ xs: 'flex-start', md: 'center' }}
            justifyContent="space-between"
            sx={{ px: 1.6, py: 1.4, borderBottom: '1px solid', borderColor: 'divider' }}
          >
            <Box>
              <Typography variant="h5" sx={{ fontSize: { xs: 32, sm: 38 } }}>
                All Invoice
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Total {tableState.data?.total ?? 0}
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', md: 'auto' } }}>
              <TextField
                size="small"
                label="From"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                size="small"
                label="To"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField size="small" label="User ID" value={userIdDraft} onChange={(e) => setUserIdDraft(e.target.value)} />
              <Button variant="outlined" onClick={onApplyFilters}>
                Filter
              </Button>
              <Button variant="contained" onClick={() => void onExport('download')}>
                Export
              </Button>
            </Stack>
          </Stack>

          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 860 }}>
              <TableHead>
                <TableRow>
                  <TableCell>ID</TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>Username</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Created</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(tableState.data?.items ?? []).map((item, idx) => (
                  <TableRow key={item.id} sx={{ '& td': { bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover' } }}>
                    <TableCell>{item.id}</TableCell>
                    <TableCell>{item.user_id}</TableCell>
                    <TableCell>{item.username ? `@${item.username}` : '-'}</TableCell>
                    <TableCell>{item.number}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatMoney(item.money)}
                    </TableCell>
                    <TableCell>{formatDate(item.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ px: 1.6, py: 1.2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Button
              variant="outlined"
              size="small"
              disabled={page <= 1 || tableState.loading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Prev
            </Button>
            <Typography variant="body2">
              Page {tableState.data?.page ?? 1} / {tableState.data?.total_pages ?? 1}
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" size="small" onClick={onResetFilters}>
                Reset
              </Button>
              <Button
                variant="outlined"
                size="small"
                disabled={page >= (tableState.data?.total_pages ?? 1) || tableState.loading}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </Button>
            </Stack>
          </Stack>
        </Paper>

        <Stack spacing={1.3}>
          <Paper elevation={0} sx={{ p: 1.6, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="h5" sx={{ fontSize: { xs: 30, sm: 36 } }}>
                Transaction
              </Typography>
              <Chip label="Monthly" />
            </Stack>
            <Stack direction="row" spacing={0.8} mb={1.3}>
              <Chip label="Total Transaction" color="primary" />
              <Chip label="Total Sales" />
              <Chip label="Total Payment" />
            </Stack>
            <Typography variant="h4" sx={{ fontSize: { xs: 34, sm: 44 }, mb: 0.5 }}>
              {formatMoney(stats?.sum ?? 0)}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              This month day sale volume is based on current filter.
            </Typography>
            <SparklineArea title="Transaction trend" points={transactionPoints} color="#1f9cf0" />
          </Paper>

          <Paper elevation={0} sx={{ p: 1.6, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.2}>
              <Typography variant="h5" sx={{ fontSize: { xs: 30, sm: 36 } }}>
                Transaction View
              </Typography>
              <Typography variant="h6">{formatMoney(stats?.sum ?? 0)}</Typography>
            </Stack>
            <DonutMini
              title="Payment distribution"
              centerLabel={formatMoney(stats?.avg ?? 0)}
              segments={[
                { label: 'Transaction', value: stats?.count ?? 0, color: '#1f9cf0' },
                { label: 'Total Sales', value: Math.max(1, Math.round(stats?.avg ?? 0)), color: '#f5a623' },
                { label: 'Payment', value: stats?.unique_users ?? 0, color: '#80bd5d' },
              ]}
            />
          </Paper>
        </Stack>
      </Box>

      {(tableState.loading || statsState.loading) && (
        <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="body2">Payment details yuklanmoqda...</Typography>
          </Stack>
        </Paper>
      )}

      {isMobile && (
        <Box
          sx={{
            position: 'sticky',
            bottom: 12,
            zIndex: 18,
            pt: 0.5,
          }}
        >
          <Button
            fullWidth
            variant="contained"
            sx={{
              minHeight: 50,
              borderRadius: 4,
              boxShadow:
                theme.palette.mode === 'dark'
                  ? '0 16px 36px rgba(18,38,66,0.45)'
                  : '0 16px 36px rgba(16,56,97,0.2)',
            }}
            onClick={() => void onExport('bot')}
            disabled={actionState.loading}
          >
            Request Payment
          </Button>
        </Box>
      )}
    </Page>
  );
};
