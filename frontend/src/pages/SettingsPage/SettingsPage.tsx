import type { FC } from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
  Chip,
} from '@mui/material';

import { useAuth } from '@/auth/AuthContext.tsx';
import { Page } from '@/components/Page.tsx';
import { fetchPanel, updatePanel } from './api';
import type { PanelSnapshot } from './types';

function numberOrZero(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.trunc(parsed);
}

export const SettingsPage: FC = () => {
  const { authorizedFetch } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [form, setForm] = useState<PanelSnapshot>({
    money: 0,
    referall_money: 0,
    minimal_withdraw: 0,
    bot_status: false,
  });

  useEffect(() => {
    setLoading(true);
    fetchPanel(authorizedFetch)
      .then((data) => {
        setForm(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Panel yuklashda xatolik');
      })
      .finally(() => setLoading(false));
  }, [authorizedFetch]);

  const onSave = async () => {
    setSaving(true);
    setInfo(null);
    setError(null);

    try {
      const payload: PanelSnapshot = {
        money: numberOrZero(String(form.money)),
        referall_money: numberOrZero(String(form.referall_money)),
        minimal_withdraw: numberOrZero(String(form.minimal_withdraw)),
        bot_status: Boolean(form.bot_status),
      };

      const updated = await updatePanel(authorizedFetch, payload);
      setForm(updated);
      setInfo('Sozlamalar saqlandi');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const cards = useMemo(
    () => [
      { label: 'Vote narxi', value: form.money.toLocaleString() },
      { label: 'Referal bonusi', value: form.referall_money.toLocaleString() },
      { label: 'Minimal withdraw', value: form.minimal_withdraw.toLocaleString() },
    ],
    [form],
  );

  return (
    <Page>
      <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 750 }}>
                Settings
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Bot panel konfiguratsiyasi shu yerda boshqariladi.
              </Typography>
            </Box>
            <Chip
              size="small"
              color={form.bot_status ? 'success' : 'default'}
              label={form.bot_status ? 'Bot faol' : "Bot o'chirilgan"}
            />
          </Stack>
        </Stack>
      </Paper>

      {loading && <CircularProgress size={24} />}
      {error && <Alert severity="error">{error}</Alert>}
      {info && <Alert severity="success">{info}</Alert>}

      {!loading && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1.2fr 0.8fr' }, gap: 1.25 }}>
          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
            <Stack spacing={2}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Har bir ovoz puli"
                value={form.money}
                onChange={(e) => setForm((prev) => ({ ...prev, money: numberOrZero(e.target.value) }))}
              />
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Referall puli"
                value={form.referall_money}
                onChange={(e) => setForm((prev) => ({ ...prev, referall_money: numberOrZero(e.target.value) }))}
              />
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Minimal withdraw"
                value={form.minimal_withdraw}
                onChange={(e) => setForm((prev) => ({ ...prev, minimal_withdraw: numberOrZero(e.target.value) }))}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={form.bot_status}
                    onChange={(e) => setForm((prev) => ({ ...prev, bot_status: e.target.checked }))}
                  />
                }
                label={form.bot_status ? 'Bot faol' : 'Bot o`chirilgan'}
              />

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button variant="contained" onClick={() => void onSave()} disabled={saving || loading}>
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </Button>
                <Button variant="outlined" disabled={saving || loading} onClick={() => setInfo('Preview yangilandi')}>
                  Preview yangilash
                </Button>
              </Stack>
            </Stack>
          </Paper>

          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              Live preview
            </Typography>
            <Stack spacing={1}>
              {cards.map((item) => (
                <Paper key={item.label} variant="outlined" sx={{ p: 1.2, borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary">
                    {item.label}
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {item.value}
                  </Typography>
                </Paper>
              ))}
              <Paper
                variant="outlined"
                sx={{
                  p: 1.2,
                  borderRadius: 2,
                  borderStyle: 'dashed',
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  Bot status
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>
                  {form.bot_status ? 'Faol' : "O'chirilgan"}
                </Typography>
              </Paper>
            </Stack>
          </Paper>
        </Box>
      )}
    </Page>
  );
};
