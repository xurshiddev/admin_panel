import { Box, Stack, Typography } from '@mui/material';

interface BarPoint {
  label: string;
  first: number;
  second: number;
  third?: number;
}

export function StackedBars({
  title,
  points,
  firstColor = '#0ea5e9',
  secondColor = '#14b8a6',
  thirdColor = '#f97316',
}: {
  title: string;
  points: BarPoint[];
  firstColor?: string;
  secondColor?: string;
  thirdColor?: string;
}) {
  const safe = points.length > 0 ? points : [{ label: '-', first: 0, second: 0, third: 0 }];
  const hasData = safe.some((point) => point.first > 0 || point.second > 0 || (point.third ?? 0) > 0);

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1.25, fontWeight: 700 }}>
        {title}
      </Typography>
      {!hasData && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          No data yet
        </Typography>
      )}

      <Stack spacing={1}>
        {safe.map((point) => {
          const total = Math.max(point.first + point.second + (point.third ?? 0), 1);
          const firstWidth = `${(point.first / total) * 100}%`;
          const secondWidth = `${(point.second / total) * 100}%`;
          const thirdWidth = `${((point.third ?? 0) / total) * 100}%`;

          return (
            <Box key={point.label}>
              <Stack direction="row" justifyContent="space-between" mb={0.4}>
                <Typography variant="caption" color="text.secondary">
                  {point.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {total}
                </Typography>
              </Stack>
              <Box sx={{ display: 'flex', height: 8, borderRadius: 2, overflow: 'hidden', bgcolor: 'action.hover' }}>
                <Box sx={{ width: firstWidth, bgcolor: firstColor }} />
                <Box sx={{ width: secondWidth, bgcolor: secondColor }} />
                <Box sx={{ width: thirdWidth, bgcolor: thirdColor }} />
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
