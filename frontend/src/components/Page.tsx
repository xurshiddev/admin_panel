import { backButton } from '@tma.js/sdk-react';
import { Box } from '@mui/material';
import { type PropsWithChildren, useEffect } from 'react';

export function Page({ children }: PropsWithChildren) {
  useEffect(() => {
    backButton.hide();
  }, []);

  return (
    <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {children}
    </Box>
  );
}
