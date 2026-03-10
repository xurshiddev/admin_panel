import { Box, Link, Paper, Stack, Typography } from '@mui/material';

export function EnvUnsupported() {
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        background:
          'radial-gradient(800px 500px at 10% -20%, rgba(14,165,233,0.24), transparent), radial-gradient(700px 500px at 95% 0%, rgba(20,184,166,0.18), transparent), #eef4fb',
      }}
    >
      <Paper elevation={0} sx={{ p: 3, maxWidth: 560, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <Stack spacing={1.2}>
          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
            Telegram Mini App
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 750 }}>
            Qurilma muhiti qo'llab-quvvatlanmadi
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Telegram client versiyasi eski bo'lishi mumkin. Iltimos Telegramni yangilang va mini appni qayta oching.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Yordam kerak bo'lsa admin bilan bog'laning yoki desktop Telegram orqali tekshirib ko'ring.
          </Typography>
          <Link href="https://telegram.org" target="_blank" rel="noreferrer" underline="hover">
            Telegramni yangilash
          </Link>
        </Stack>
      </Paper>
    </Box>
  );
}
