import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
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
import { Page } from '@/components/Page.tsx';
import { useAuth } from '@/auth/AuthContext.tsx';
import { exportUsersDownload, exportUsersToBot, fetchUserActivity, fetchUsers, patchUser } from './api';
import type { UserActivityResponse, UserListItem, UsersListResponse } from './types';

function formatDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString();
}

function StatCard({
  title,
  value,
  helper,
  tone = '#1f9cf0',
}: {
  title: string;
  value: string;
  helper: string;
  tone?: string;
}) {
  return (
    <Paper elevation={0} sx={{ p: 1.8, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="subtitle1">{title}</Typography>
      <Typography variant="h5" sx={{ mt: 0.8, mb: 0.7, fontWeight: 800 }}>
        {value}
      </Typography>
      <Chip
        size="small"
        label={helper}
        sx={{
          bgcolor: `${tone}1c`,
          color: tone,
          borderRadius: 2.5,
        }}
      />
    </Paper>
  );
}

export const UsersPage: FC = () => {
  const { authorizedFetch } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);

  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    data: UsersListResponse | null;
  }>({ loading: true, error: null, data: null });

  const [actionState, setActionState] = useState<{ loading: boolean; message: string | null }>({
    loading: false,
    message: null,
  });
  const [exportState, setExportState] = useState<{ loading: boolean; message: string | null }>({
    loading: false,
    message: null,
  });
  const [activity, setActivity] = useState<{
    open: boolean;
    loading: boolean;
    error: string | null;
    data: UserActivityResponse | null;
  }>({ open: false, loading: false, error: null, data: null });

  const loadUsers = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    fetchUsers(authorizedFetch, page, pageSize, search)
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Users yuklashda xatolik';
        setState({ loading: false, error: message, data: null });
      });
  }, [authorizedFetch, page, pageSize, search]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const onSearchSubmit = () => {
    setPage(1);
    setSearch(searchDraft);
  };

  const onExport = async (format: 'csv' | 'txt', delivery: 'download' | 'bot') => {
    setExportState({ loading: true, message: null });

    try {
      if (delivery === 'download') {
        const { blob, filename } = await exportUsersDownload(authorizedFetch, format);
        const fallbackName = format === 'csv' ? 'users.csv' : 'users.txt';
        triggerBrowserDownload(blob, filename || fallbackName);
        setExportState({ loading: false, message: 'Fayl yuklab olindi' });
      } else {
        const response = await exportUsersToBot(authorizedFetch, format);
        setExportState({ loading: false, message: response.detail || 'Fayl botga yuborildi' });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export xatosi';
      setExportState({ loading: false, message });
    }
  };

  const runUserAction = async (message: string, action: () => Promise<void>) => {
    setActionState({ loading: true, message: null });
    try {
      await action();
      setActionState({ loading: false, message });
      loadUsers();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'User action xatosi';
      setActionState({ loading: false, message: errorMessage });
    }
  };

  const onToggleUser = (item: UserListItem) =>
    runUserAction(item.is_active ? 'User bloklandi' : 'User aktiv qilindi', async () => {
      await patchUser(authorizedFetch, item.id, { is_active: !item.is_active });
    });

  const onBalanceDelta = (item: UserListItem, delta: number) =>
    runUserAction('Balance yangilandi', async () => {
      await patchUser(authorizedFetch, item.id, { balance_delta: delta });
    });

  const onBalanceSet = (item: UserListItem) => {
    const value = window.prompt('Yangi balance qiymati (musbat son)', String(item.balance));
    if (!value) return;
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric < 0) {
      setActionState({ loading: false, message: "Noto'g'ri balance qiymati" });
      return;
    }
    void runUserAction('Balance set qilindi', async () => {
      await patchUser(authorizedFetch, item.id, { balance_set: Math.trunc(numeric) });
    });
  };

  const onOpenActivity = async (item: UserListItem) => {
    setActivity({ open: true, loading: true, error: null, data: null });
    try {
      const data = await fetchUserActivity(authorizedFetch, item.id, 20);
      setActivity({ open: true, loading: false, error: null, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Activity yuklashda xatolik';
      setActivity({ open: true, loading: false, error: message, data: null });
    }
  };

  const currentItems = state.data?.items ?? [];

  const stats = useMemo(() => {
    const total = state.data?.total ?? 0;
    const active = currentItems.filter((item) => item.is_active).length;
    const inactive = currentItems.length - active;
    const avgBalance = currentItems.length > 0 ? currentItems.reduce((sum, item) => sum + item.balance, 0) / currentItems.length : 0;
    return { total, active, inactive, avgBalance };
  }, [currentItems, state.data?.total]);

  return (
    <Page>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }}>
        <Typography variant="h4" sx={{ fontSize: { xs: 32, sm: 42 } }}>
          Users Control
        </Typography>
        <Chip label={`Jami: ${state.data?.total ?? 0}`} />
      </Stack>

      <Box sx={{ overflowX: 'auto' }}>
        <Stack direction="row" spacing={1.2} sx={{ minWidth: { xs: 860, md: 0 } }}>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <StatCard title="Total Users" value={String(stats.total)} helper="all users" tone="#1f9cf0" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <StatCard title="Active" value={String(stats.active)} helper="current page" tone="#80bd5d" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <StatCard title="Inactive" value={String(stats.inactive)} helper="current page" tone="#f5a623" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <StatCard title="Avg Balance" value={stats.avgBalance.toFixed(0)} helper="current page" tone="#d12eff" />
          </Box>
        </Stack>
      </Box>

      <Paper elevation={0} sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
        <Stack spacing={1.2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
            <TextField
              size="small"
              fullWidth
              label="Search (id/username/referal)"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSearchSubmit();
              }}
            />
            <Button variant="contained" sx={{ minWidth: { md: 130 } }} onClick={onSearchSubmit}>
              Search
            </Button>
            <Button variant="outlined" sx={{ minWidth: { md: 120 } }} onClick={() => void onExport('csv', 'download')} disabled={exportState.loading}>
              CSV
            </Button>
            <Button variant="outlined" sx={{ minWidth: { md: 120 } }} onClick={() => void onExport('txt', 'download')} disabled={exportState.loading}>
              TXT
            </Button>
            <Button variant="outlined" sx={{ minWidth: { md: 120 } }} onClick={() => void onExport('csv', 'bot')} disabled={exportState.loading}>
              CSV BOT
            </Button>
            <Button variant="outlined" sx={{ minWidth: { md: 120 } }} onClick={() => void onExport('txt', 'bot')} disabled={exportState.loading}>
              TXT BOT
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {exportState.message && <Alert severity="info">{exportState.message}</Alert>}
      {actionState.message && <Alert severity="info">{actionState.message}</Alert>}
      {state.error && <Alert severity="error">{state.error}</Alert>}

      {state.loading && (
        <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="body2">Users yuklanmoqda...</Typography>
          </Stack>
        </Paper>
      )}

      {!state.loading && state.data && (
        <>
          {isMobile ? (
            <Stack spacing={1.1}>
              {state.data.items.map((item) => (
                <Paper key={item.id} elevation={0} sx={{ p: 1.2, border: '1px solid', borderColor: 'divider' }}>
                  <Stack spacing={0.55}>
                    <Typography variant="subtitle1">{item.username ? `@${item.username}` : `User ${item.id}`}</Typography>
                    <Typography variant="body2">ID: {item.id}</Typography>
                    <Typography variant="body2">Balance: {item.balance}</Typography>
                    <Typography variant="body2">Referals: {item.referalls_count}</Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      Referal by: {item.referal_by || '-'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Created: {formatDate(item.created_at)}
                    </Typography>
                    <Stack direction="row" spacing={0.8} flexWrap="wrap">
                      <Button size="small" variant="outlined" color={item.is_active ? 'warning' : 'success'} disabled={actionState.loading} onClick={() => void onToggleUser(item)}>
                        {item.is_active ? 'Block' : 'Unblock'}
                      </Button>
                      <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onBalanceDelta(item, 1000)}>
                        +1000
                      </Button>
                      <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onBalanceDelta(item, -1000)}>
                        -1000
                      </Button>
                      <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => onBalanceSet(item)}>
                        Set
                      </Button>
                      <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onOpenActivity(item)}>
                        Activity
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          ) : (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 1100 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>ID</TableCell>
                    <TableCell>Username</TableCell>
                    <TableCell>Balance</TableCell>
                    <TableCell>Referals</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Referal By</TableCell>
                    <TableCell>Created</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {state.data.items.map((item, idx) => (
                    <TableRow
                      key={item.id}
                      sx={{
                        '& td': {
                          bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover',
                        },
                      }}
                    >
                      <TableCell>{item.id}</TableCell>
                      <TableCell>{item.username ? `@${item.username}` : '-'}</TableCell>
                      <TableCell>{item.balance}</TableCell>
                      <TableCell>{item.referalls_count}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={item.is_active ? 'active' : 'inactive'}
                          sx={{
                            bgcolor: item.is_active ? 'rgba(128,189,93,0.2)' : 'rgba(245,166,35,0.2)',
                            color: item.is_active ? '#5f9c3f' : '#cc8a1e',
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220, wordBreak: 'break-all' }}>{item.referal_by || '-'}</TableCell>
                      <TableCell>{formatDate(item.created_at)}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.7} flexWrap="wrap" rowGap={0.7}>
                          <Button size="small" variant="outlined" color={item.is_active ? 'warning' : 'success'} disabled={actionState.loading} onClick={() => void onToggleUser(item)}>
                            {item.is_active ? 'Block' : 'Unblock'}
                          </Button>
                          <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onBalanceDelta(item, 1000)}>
                            +1000
                          </Button>
                          <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onBalanceDelta(item, -1000)}>
                            -1000
                          </Button>
                          <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => onBalanceSet(item)}>
                            Set
                          </Button>
                          <Button size="small" variant="outlined" disabled={actionState.loading} onClick={() => void onOpenActivity(item)}>
                            Activity
                          </Button>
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
              Hech narsa topilmadi.
            </Typography>
          )}

          <Paper elevation={0} sx={{ p: 1.2, border: '1px solid', borderColor: 'divider' }}>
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

      <Drawer
        anchor={isMobile ? 'bottom' : 'right'}
        open={activity.open}
        onClose={() => setActivity((prev) => ({ ...prev, open: false }))}
        PaperProps={{
          sx: {
            width: isMobile ? '100%' : 560,
            p: 2,
            borderTopLeftRadius: isMobile ? 16 : 0,
            borderTopRightRadius: isMobile ? 16 : 0,
          },
        }}
      >
        <Stack spacing={1.2}>
          <Typography variant="h5" sx={{ fontSize: { xs: 30, sm: 36 } }}>
            User activity
          </Typography>

          {activity.loading && <CircularProgress size={22} />}
          {activity.error && <Alert severity="error">{activity.error}</Alert>}

          {!activity.loading && activity.data && (
            <>
              <Paper variant="outlined" sx={{ p: 1.2 }}>
                <Typography variant="body2">
                  <b>ID:</b> {activity.data.user.id}
                </Typography>
                <Typography variant="body2">
                  <b>Username:</b> {activity.data.user.username ? `@${activity.data.user.username}` : '-'}
                </Typography>
                <Typography variant="body2">
                  <b>Balance:</b> {activity.data.user.balance}
                </Typography>
                <Typography variant="body2">
                  <b>Status:</b> {activity.data.user.is_active ? 'active' : 'inactive'}
                </Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                  <b>Referal by:</b> {activity.data.user.referal_by || '-'}
                </Typography>
              </Paper>

              <Divider />
              <Typography variant="subtitle1">So'nggi numbers</Typography>
              <Stack spacing={0.8}>
                {activity.data.numbers.map((item) => (
                  <Paper key={item.id} variant="outlined" sx={{ p: 1 }}>
                    <Typography variant="body2">
                      <b>#{item.id}</b> | {item.number}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      app: {item.app_id || '-'} | status: {item.voted ? 'voted' : 'pending'} | {formatDate(item.created_at)}
                    </Typography>
                  </Paper>
                ))}
                {activity.data.numbers.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    Numbers topilmadi.
                  </Typography>
                )}
              </Stack>

              <Divider />
              <Typography variant="subtitle1">So'nggi withdraws</Typography>
              <Stack spacing={0.8}>
                {activity.data.withdraws.map((item) => (
                  <Paper key={item.id} variant="outlined" sx={{ p: 1 }}>
                    <Typography variant="body2">
                      <b>#{item.id}</b> | {item.money} | {item.number}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(item.created_at)}
                    </Typography>
                  </Paper>
                ))}
                {activity.data.withdraws.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    Withdraw topilmadi.
                  </Typography>
                )}
              </Stack>
            </>
          )}
        </Stack>
      </Drawer>
    </Page>
  );
};
