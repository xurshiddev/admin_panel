import type { FC } from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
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
  Chip,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { useAuth } from '@/auth/AuthContext.tsx';
import { Page } from '@/components/Page.tsx';
import { createReferall, deleteReferall, fetchReferalls } from './api';
import type { ReferallItem } from './types';

export const ReferallsPage: FC = () => {
  const { authorizedFetch } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [name, setName] = useState('');
  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    info: string | null;
    items: ReferallItem[];
  }>({
    loading: true,
    error: null,
    info: null,
    items: [],
  });

  const loadReferalls = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    fetchReferalls(authorizedFetch)
      .then((items) => {
        setState({ loading: false, error: null, info: null, items });
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Referallarni yuklashda xatolik';
        setState({ loading: false, error: message, info: null, items: [] });
      });
  }, [authorizedFetch]);

  useEffect(() => {
    loadReferalls();
  }, [loadReferalls]);

  const onCreate = async () => {
    if (!name.trim()) return;

    setState((prev) => ({ ...prev, loading: true, error: null, info: null }));
    try {
      await createReferall(authorizedFetch, name.trim());
      setName('');
      setState((prev) => ({ ...prev, loading: false, error: null, info: 'Referall qo`shildi' }));
      loadReferalls();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Referall qo`shishda xatolik';
      setState((prev) => ({ ...prev, loading: false, error: message, info: null }));
    }
  };

  const onDelete = async (item: ReferallItem) => {
    const ok = window.confirm(`Referall o'chirilsinmi?\n${item.name}`);
    if (!ok) return;

    setState((prev) => ({ ...prev, loading: true, error: null, info: null }));
    try {
      await deleteReferall(authorizedFetch, item.name);
      setState((prev) => ({ ...prev, loading: false, error: null, info: 'Referall o`chirildi' }));
      loadReferalls();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Referall o`chirishda xatolik';
      setState((prev) => ({ ...prev, loading: false, error: message, info: null }));
    }
  };

  const onCopy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setState((prev) => ({ ...prev, info: 'Link copy qilindi' }));
    } catch {
      setState((prev) => ({ ...prev, info: 'Link copy qilib bo`lmadi' }));
    }
  };

  const totalVotedAll = state.items.reduce((sum, item) => sum + item.voted_count, 0);
  const conversionRate = (item: ReferallItem): string => {
    const denom = item.voted_count + item.not_voted_count;
    if (denom <= 0) return '0%';
    return `${((item.voted_count / denom) * 100).toFixed(1)}%`;
  };
  const shareOfVotes = (item: ReferallItem): string => {
    if (totalVotedAll <= 0) return '0%';
    return `${((item.voted_count / totalVotedAll) * 100).toFixed(1)}%`;
  };

  return (
    <Page>
      <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 750 }}>
                Referalls
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Referal kampaniyalarini yaratish, linklarni nusxalash va nazorat qilish.
              </Typography>
            </Box>
            <Chip label={`Jami: ${state.items.length}`} size="small" />
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              size="small"
              fullWidth
              label="Yangi referall (lowercase_snake)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button variant="contained" sx={{ minWidth: { sm: 120 } }} disabled={state.loading} onClick={() => void onCreate()}>
              Add
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {state.error && <Alert severity="error">{state.error}</Alert>}
      {state.info && <Alert severity="success">{state.info}</Alert>}
      {state.loading && <CircularProgress size={24} />}

      {!state.loading && (
        <>
          {isMobile ? (
            <Stack spacing={1.1}>
              {state.items.map((item) => (
                <Paper key={item.name} elevation={0} sx={{ p: 1.2, border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
                  <Stack spacing={0.45}>
                    <Typography variant="body2"><b>Name:</b> {item.name}</Typography>
                    <Typography variant="body2"><b>Total users:</b> {item.total_users}</Typography>
                    <Typography variant="body2"><b>Voted:</b> {item.voted_count}</Typography>
                    <Typography variant="body2"><b>Not voted:</b> {item.not_voted_count}</Typography>
                    <Typography variant="body2"><b>Conversion:</b> {conversionRate(item)}</Typography>
                    <Typography variant="body2"><b>Share of votes:</b> {shareOfVotes(item)}</Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      <b>Link:</b> {item.ref_link}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" fullWidth variant="outlined" onClick={() => void onCopy(item.ref_link)}>
                        Copy link
                      </Button>
                      <Button size="small" fullWidth color="error" variant="outlined" onClick={() => void onDelete(item)}>
                        Delete
                      </Button>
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
                    <TableCell>Name</TableCell>
                    <TableCell>Total users</TableCell>
                    <TableCell>Voted</TableCell>
                    <TableCell>Not voted</TableCell>
                    <TableCell>Conversion</TableCell>
                    <TableCell>Share</TableCell>
                    <TableCell>Link</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {state.items.map((item, idx) => (
                    <TableRow key={item.name} sx={{ '& td': { bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover' } }}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.total_users}</TableCell>
                      <TableCell>{item.voted_count}</TableCell>
                      <TableCell>{item.not_voted_count}</TableCell>
                      <TableCell>{conversionRate(item)}</TableCell>
                      <TableCell>{shareOfVotes(item)}</TableCell>
                      <TableCell sx={{ maxWidth: 260, wordBreak: 'break-all' }}>
                        <Typography variant="body2">{item.ref_link}</Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1}>
                          <Button size="small" variant="outlined" onClick={() => void onCopy(item.ref_link)}>
                            Copy
                          </Button>
                          <Button size="small" color="error" variant="outlined" onClick={() => void onDelete(item)}>
                            Delete
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {state.items.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Referall topilmadi.
            </Typography>
          )}
        </>
      )}
    </Page>
  );
};
