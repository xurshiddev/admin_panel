import type { AuthorizedFetch } from '@/api/client';
import { apiJson } from '@/api/client';

import type { PanelSnapshot } from './types';

export async function fetchPanel(authorizedFetch: AuthorizedFetch): Promise<PanelSnapshot> {
  return apiJson<PanelSnapshot>(authorizedFetch, '/api/admin/panel');
}

export async function updatePanel(
  authorizedFetch: AuthorizedFetch,
  payload: PanelSnapshot,
): Promise<PanelSnapshot> {
  return apiJson<PanelSnapshot>(authorizedFetch, '/api/admin/panel', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
