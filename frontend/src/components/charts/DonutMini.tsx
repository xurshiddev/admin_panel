import { Box, Stack, Typography } from '@mui/material';

interface Segment {
  label: string;
  value: number;
  color: string;
}

export function DonutMini({ title, centerLabel, segments }: { title: string; centerLabel: string; segments: Segment[] }) {
  const rawTotal = segments.reduce((sum, segment) => sum + segment.value, 0);
  const total = Math.max(rawTotal, 1);
  const hasData = rawTotal > 0;

  let current = 0;
  const stops = segments.map((segment) => {
    const start = (current / total) * 100;
    current += segment.value;
    const end = (current / total) * 100;
    return `${segment.color} ${start}% ${end}%`;
  });

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1.25, fontWeight: 700 }}>
        {title}
      </Typography>

      <Stack direction="row" spacing={2} alignItems="center">
        <Box
          sx={{
            position: 'relative',
            width: 110,
            height: 110,
            borderRadius: '50%',
            background: hasData ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(#cfd8e3 0% 100%)',
            flexShrink: 0,
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 16,
              borderRadius: '50%',
              bgcolor: 'background.paper',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              {hasData ? centerLabel : 'No data'}
            </Typography>
          </Box>
        </Box>

        <Stack spacing={0.75}>
          {segments.map((segment) => (
            <Stack key={segment.label} direction="row" spacing={1} alignItems="center">
              <Box sx={{ width: 10, height: 10, borderRadius: 0.6, bgcolor: segment.color }} />
              <Typography variant="caption" color="text.secondary">
                {segment.label}: {segment.value}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}
