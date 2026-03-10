import type { AuthorizedFetch } from '@/api/client';
import { apiDownload, apiJson } from '@/api/client';

import type {
  AppItem,
  AppsListResponse,
  AppStatsResponse,
  AppTimeseriesPoint,
  ExportBotResponse,
} from './types';

export async function fetchApps(
  authorizedFetch: AuthorizedFetch,
  page: number,
  pageSize: number,
): Promise<AppsListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiJson<AppsListResponse>(authorizedFetch, `/api/admin/apps?${params.toString()}`);
}

export async function createApp(authorizedFetch: AuthorizedFetch, source: string): Promise<AppItem> {
  return apiJson<AppItem>(authorizedFetch, '/api/admin/apps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source }),
  });
}

export async function updateAppStatus(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
  isActive: boolean,
): Promise<AppItem> {
  return apiJson<AppItem>(authorizedFetch, `/api/admin/apps/${applicationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_active: isActive }),
  });
}

export async function removeApp(authorizedFetch: AuthorizedFetch, applicationId: string): Promise<{ success: boolean }> {
  return apiJson<{ success: boolean }>(authorizedFetch, `/api/admin/apps/${applicationId}`, {
    method: 'DELETE',
  });
}

export async function fetchAppStats(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
): Promise<AppStatsResponse> {
  return apiJson<AppStatsResponse>(authorizedFetch, `/api/admin/apps/${applicationId}/stats`);
}

export async function fetchAppTimeseries(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
  days = 14,
): Promise<AppTimeseriesPoint[]> {
  return apiJson<AppTimeseriesPoint[]>(authorizedFetch, `/api/admin/apps/${applicationId}/timeseries?days=${days}`);
}

export async function exportAppNumbersDownload(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
): Promise<{ blob: Blob; filename: string | null }> {
  return apiDownload(authorizedFetch, `/api/admin/apps/${applicationId}/numbers/export?delivery=download`);
}

export async function exportAppNumbersToBot(
  authorizedFetch: AuthorizedFetch,
  applicationId: string,
): Promise<ExportBotResponse> {
  return apiJson<ExportBotResponse>(authorizedFetch, `/api/admin/apps/${applicationId}/numbers/export?delivery=bot`);
}
