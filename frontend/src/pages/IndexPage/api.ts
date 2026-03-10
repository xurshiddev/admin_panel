import type { AuthorizedFetch } from '@/api/client';
import { apiJson } from '@/api/client';

import type { DashboardData } from './types';

export async function fetchDashboardData(authorizedFetch: AuthorizedFetch): Promise<DashboardData> {
  return apiJson<DashboardData>(authorizedFetch, '/api/admin/dashboard/v2');
}

export async function updateMahallaStatus(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
  isActive: boolean,
): Promise<void> {
  await apiJson(authorizedFetch, `/api/admin/apps/${applicationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_active: isActive }),
  });
}

