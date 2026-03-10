import { Box, Stack, Typography } from '@mui/material';

interface Point {
  label: string;
  value: number;
}

export function SparklineArea({
  title,
  points,
  color = '#0284c7',
}: {
  title: string;
  points: Point[];
  color?: string;
}) {
  const safe = points.length > 0 ? points : [{ label: 'N/A', value: 0 }];
  const values = safe.map((point) => point.value);
  const max = Math.max(...values, 1);
  const hasSignal = values.some((value) => value > 0);
  const gradientId = `sparkFill-${title.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  const path = safe
    .map((point, idx) => {
      const x = (idx / Math.max(safe.length - 1, 1)) * 100;
      const y = 100 - (point.value / max) * 100;
      return `${x},${y}`;
    })
    .join(' ');

  const areaPath = `0,100 ${path} 100,100`;

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>
        {title}
      </Typography>

      <Box sx={{ width: '100%', height: 170, borderRadius: 2, overflow: 'hidden' }}>
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0.03" />
            </linearGradient>
          </defs>
          {!hasSignal && (
            <>
              <line x1="0" y1="20" x2="100" y2="20" stroke={color} strokeOpacity="0.14" strokeDasharray="2 2" />
              <line x1="0" y1="50" x2="100" y2="50" stroke={color} strokeOpacity="0.14" strokeDasharray="2 2" />
              <line x1="0" y1="80" x2="100" y2="80" stroke={color} strokeOpacity="0.14" strokeDasharray="2 2" />
            </>
          )}
          <polyline
            fill={`url(#${gradientId})`}
            stroke="none"
            points={areaPath}
          />
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            points={path}
          />
          {!hasSignal && (
            <text x="50" y="55" textAnchor="middle" fontSize="6" fill={color} opacity="0.7">
              No data
            </text>
          )}
        </svg>
      </Box>

      <Stack direction="row" justifyContent="space-between" mt={1.25}>
        <Typography variant="caption" color="text.secondary">
          {safe[0]?.label}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {safe[safe.length - 1]?.label}
        </Typography>
      </Stack>
    </Box>
  );
}
