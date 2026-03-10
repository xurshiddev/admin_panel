import type { AuthorizedFetch } from '@/api/client';
import { apiJson } from '@/api/client';

import type { ReferallItem } from './types';

export async function fetchReferalls(authorizedFetch: AuthorizedFetch): Promise<ReferallItem[]> {
  return apiJson<ReferallItem[]>(authorizedFetch, '/api/admin/referalls');
}

export async function createReferall(authorizedFetch: AuthorizedFetch, name: string): Promise<ReferallItem> {
  return apiJson<ReferallItem>(authorizedFetch, '/api/admin/referalls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export async function deleteReferall(authorizedFetch: AuthorizedFetch, name: string): Promise<{ success: boolean }> {
  return apiJson<{ success: boolean }>(authorizedFetch, `/api/admin/referalls/${name}`, {
    method: 'DELETE',
  });
}
