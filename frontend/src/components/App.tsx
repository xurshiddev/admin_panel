import { Navigate, Route, Routes, HashRouter } from 'react-router-dom';
import { miniApp, useSignal } from '@tma.js/sdk-react';
import { Alert, Box, Button, CircularProgress, CssBaseline, Paper, Stack, Typography } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { Suspense, useMemo } from 'react';

import { useAuth } from '@/auth/AuthContext.tsx';
import { AdminShell } from '@/components/layout/AdminShell.tsx';
import { routes } from '@/navigation/routes.tsx';

function AuthScreen({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        px: 2.5,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: 'min(560px, 100%)',
          p: { xs: 2.5, sm: 3.2 },
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 5,
          backdropFilter: 'blur(10px)',
        }}
      >
        <Stack spacing={1.8}>
          <Typography variant="overline" sx={{ letterSpacing: 1.4 }}>
            OpenBudget Admin
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {title}
          </Typography>
          <Alert severity="info" variant="outlined">
            {subtitle}
          </Alert>
          {action && (
            <Box>
              <Button variant="contained" onClick={action.onClick}>
                {action.label}
              </Button>
            </Box>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}

export function App() {
  const isDark = useSignal(miniApp.isDark);
  const { status, error, reauth } = useAuth();

  const muiTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: isDark ? 'dark' : 'light',
          primary: {
            main: isDark ? '#2ca8ff' : '#1f9cf0',
            dark: isDark ? '#1489dc' : '#1489dc',
            contrastText: '#ffffff',
          },
          secondary: {
            main: isDark ? '#78bd52' : '#80bd5d',
            contrastText: '#ffffff',
          },
          background: {
            default: isDark ? '#0b1220' : '#eaf2f8',
            paper: isDark ? '#121c2c' : '#f8fbff',
          },
          text: {
            primary: isDark ? '#f0f4ff' : '#1f2837',
            secondary: isDark ? '#9ba9c3' : '#7d899d',
          },
          divider: isDark ? 'rgba(159, 179, 208, 0.22)' : 'rgba(155, 172, 192, 0.34)',
        },
        shape: {
          borderRadius: 14,
        },
        typography: {
          fontFamily: 'Poppins, Manrope, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
          h4: { fontWeight: 800, letterSpacing: '-0.02em' },
          h5: { fontWeight: 800, letterSpacing: '-0.02em' },
          h6: { fontWeight: 750 },
          subtitle1: { fontWeight: 700 },
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              ':root': {
                colorScheme: isDark ? 'dark' : 'light',
              },
              body: {
                margin: 0,
                background:
                  isDark
                    ? 'radial-gradient(1100px 760px at -8% -20%, rgba(31,156,240,0.18), transparent), radial-gradient(900px 560px at 100% 0%, rgba(120,189,82,0.12), transparent), #0b1220'
                    : 'radial-gradient(1000px 600px at -8% -16%, rgba(31,156,240,0.19), transparent), radial-gradient(880px 480px at 100% 0%, rgba(128,189,93,0.1), transparent), #eaf2f8',
                color: isDark ? '#f0f4ff' : '#1f2837',
              },
            },
          },
          MuiContainer: {
            styleOverrides: {
              root: {
                paddingLeft: 0,
                paddingRight: 0,
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: 14,
                boxShadow: 'none',
                minHeight: 42,
              },
              outlined: {
                borderWidth: 1.2,
              },
            },
          },
          MuiIconButton: {
            styleOverrides: {
              root: {
                borderRadius: 12,
              },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              root: {
                borderRadius: 14,
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                borderRadius: 14,
              },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: {
                borderRadius: 10,
                fontWeight: 600,
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              root: {
                borderColor: isDark ? 'rgba(159, 179, 208, 0.2)' : 'rgba(155, 172, 192, 0.28)',
              },
              head: {
                fontWeight: 700,
              },
            },
          },
        },
      }),
    [isDark],
  );

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline enableColorScheme />

      {status === 'loading' && (
        <AuthScreen
          title="Autentifikatsiya"
          subtitle="Telegram initData tekshirilmoqda. Iltimos kuting..."
        />
      )}

      {status === 'error' && (
        <AuthScreen
          title="Auth xatoligi"
          subtitle={error || 'Noma`lum xatolik yuz berdi'}
          action={{
            label: 'Qayta urinish',
            onClick: () => {
              void reauth();
            },
          }}
        />
      )}

      {status === 'authenticated' && (
        <HashRouter>
          <AdminShell>
            <Suspense
              fallback={(
                <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress size={18} />
                    <Typography variant="body2">Sahifa yuklanmoqda...</Typography>
                  </Stack>
                </Paper>
              )}
            >
              <Routes>
                {routes.map((route) => (
                  <Route key={route.path} path={route.path} element={<route.Component />} />
                ))}
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </Suspense>
          </AdminShell>
        </HashRouter>
      )}

      {status === 'loading' && (
        <Box
          sx={{
            position: 'fixed',
            right: 12,
            bottom: 12,
            borderRadius: 3,
            px: 1.2,
            py: 0.7,
            bgcolor: 'rgba(31,156,240,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
          }}
        >
          <CircularProgress size={14} />
          <Typography variant="caption">Loading</Typography>
        </Box>
      )}
    </ThemeProvider>
  );
}
