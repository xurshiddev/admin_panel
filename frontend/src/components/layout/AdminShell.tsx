import type { PropsWithChildren } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Drawer,
  IconButton,
  InputBase,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { useAuth } from '@/auth/AuthContext.tsx';
import { routes } from '@/navigation/routes.tsx';

const RAIL_WIDTH = 82;

function routeGlyph(path: string): string {
  if (path === '/') return 'DB';
  if (path === '/users') return 'US';
  if (path === '/apps') return 'MH';
  if (path === '/referalls') return 'RF';
  if (path === '/withdraws') return 'WD';
  if (path === '/settings') return 'ST';
  return 'AP';
}

function routeOrder(path: string): number {
  if (path === '/') return 1;
  if (path === '/withdraws') return 2;
  if (path === '/users') return 3;
  if (path === '/apps') return 4;
  if (path === '/referalls') return 5;
  if (path === '/settings') return 6;
  return 99;
}

function MiniIconButton({ label }: { label: string }) {
  return (
    <IconButton
      size="small"
      sx={{
        width: { xs: 38, sm: 44 },
        height: { xs: 38, sm: 44 },
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        fontSize: { xs: 14, sm: 15 },
        fontWeight: 700,
        color: 'text.primary',
      }}
    >
      {label}
    </IconButton>
  );
}

export function AdminShell({ children }: PropsWithChildren) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');

  const navRoutes = useMemo(
    () => routes.filter((route) => route.nav).slice().sort((a, b) => routeOrder(a.path) - routeOrder(b.path)),
    [],
  );
  const activeRoute = navRoutes.find((route) => route.path === pathname) ?? navRoutes[0];

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const railContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        bgcolor: theme.palette.mode === 'dark' ? '#101b2d' : '#11233a',
        color: '#d9e5f7',
        py: 1.7,
        borderRight: '1px solid',
        borderColor: theme.palette.mode === 'dark' ? 'rgba(187,204,232,0.18)' : 'rgba(93,124,165,0.33)',
      }}
    >
      <Avatar
        sx={{
          width: 44,
          height: 44,
          bgcolor: '#2199ef',
          color: '#ffffff',
          fontWeight: 800,
          letterSpacing: '-0.01em',
          mb: 2,
        }}
      >
        ZF
      </Avatar>

      <Stack spacing={1.2} alignItems="center" flex={1}>
        {navRoutes.map((route) => {
          const selected = pathname === route.path;
          return (
            <Tooltip key={route.path} title={route.title} placement="right">
              <IconButton
                onClick={() => navigate(route.path)}
                sx={{
                  width: 44,
                  height: 44,
                  border: '1px solid',
                  borderColor: selected ? 'rgba(73,189,255,0.55)' : 'rgba(189,206,232,0.14)',
                  bgcolor: selected ? 'rgba(31,156,240,0.28)' : 'rgba(255,255,255,0.06)',
                  color: selected ? '#ffffff' : 'rgba(222,234,253,0.9)',
                  fontWeight: 800,
                  fontSize: 11,
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    bgcolor: selected ? 'rgba(31,156,240,0.42)' : 'rgba(255,255,255,0.12)',
                  },
                }}
              >
                {routeGlyph(route.path)}
              </IconButton>
            </Tooltip>
          );
        })}
      </Stack>

      <Stack spacing={1.1} alignItems="center">
        <IconButton
          onClick={() => navigate('/settings')}
          sx={{
            width: 44,
            height: 44,
            border: '1px solid rgba(189,206,232,0.14)',
            bgcolor: 'rgba(255,255,255,0.06)',
            color: 'rgba(222,234,253,0.9)',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          CFG
        </IconButton>
        <Avatar
          sx={{
            width: 36,
            height: 36,
            bgcolor: '#7cbf58',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          {(user?.first_name || user?.username || 'A').slice(0, 1).toUpperCase()}
        </Avatar>
        <Button
          size="small"
          onClick={() => logout('Sessiya yakunlandi')}
          sx={{
            color: 'rgba(224,235,251,0.92)',
            borderColor: 'rgba(189,206,232,0.24)',
            minHeight: 32,
            borderRadius: 9,
            px: 1.2,
            fontSize: 11,
            fontWeight: 700,
          }}
          variant="outlined"
        >
          EXIT
        </Button>
      </Stack>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', width: '100%' }}>
      {isDesktop ? (
        <Box sx={{ width: RAIL_WIDTH, flexShrink: 0 }}>{railContent}</Box>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          PaperProps={{
            sx: {
              width: RAIL_WIDTH,
              border: 'none',
              bgcolor: 'transparent',
            },
          }}
        >
          {railContent}
        </Drawer>
      )}

      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 20,
            px: { xs: 0.9, sm: 2.5 },
            py: { xs: 0.75, sm: 1.6 },
            borderBottom: '1px solid',
            borderColor: 'divider',
            backdropFilter: 'blur(12px)',
            bgcolor:
              theme.palette.mode === 'dark' ? 'rgba(11,18,32,0.88)' : 'rgba(234,242,248,0.92)',
          }}
        >
          <Stack direction="row" spacing={{ xs: 0.7, sm: 1.2 }} alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={{ xs: 0.75, sm: 1.1 }} alignItems="center" sx={{ minWidth: 0 }}>
              {!isDesktop && (
                <IconButton
                  onClick={() => setMobileOpen((prev) => !prev)}
                  sx={{
                    width: { xs: 38, sm: 42 },
                    height: { xs: 38, sm: 42 },
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    fontSize: { xs: 11, sm: 12 },
                    fontWeight: 700,
                  }}
                >
                  NAV
                </IconButton>
              )}
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" noWrap sx={{ fontSize: { xs: 16, sm: 30 }, lineHeight: 1.1 }}>
                  {activeRoute?.title ?? 'Admin Panel'}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>
                  {activeRoute?.description ?? 'Analytics va operatsion boshqaruv'}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
              <Box
                sx={{
                  width: { sm: 280, md: 320 },
                  px: 1.6,
                  py: 0.4,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                  borderRadius: 3,
                  display: { xs: 'none', sm: 'flex' },
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <InputBase
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search investor or task name"
                  sx={{ flex: 1, fontSize: 14 }}
                />
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                  SR
                </Typography>
              </Box>
              {!isPhone && <MiniIconButton label={theme.palette.mode === 'dark' ? 'L' : 'D'} />}
              {!isPhone && <MiniIconButton label="N" />}
            </Stack>
          </Stack>
        </Box>

        <Box
          component="main"
          sx={{
            minWidth: 0,
            px: { xs: 0.9, sm: 2.4, md: 2.8 },
            py: { xs: 1.1, sm: 1.8 },
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
