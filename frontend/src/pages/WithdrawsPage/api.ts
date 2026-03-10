import type { AuthorizedFetch } from '@/api/client';
import { apiDownload, apiJson } from '@/api/client';

import type { ExportBotResponse, WithdrawStatsResponse, WithdrawsListResponse } from './types';

interface WithdrawFilter {
  from?: string;
  to?: string;
  user_id?: number;
}

function appendFilters(params: URLSearchParams, filter: WithdrawFilter): void {
  if (filter.from) params.set('from', filter.from);
  if (filter.to) params.set('to', filter.to);
  if (typeof filter.user_id === 'number' && Number.isFinite(filter.user_id)) params.set('user_id', String(filter.user_id));
}

export async function fetchWithdraws(
  authorizedFetch: AuthorizedFetch,
  page: number,
  pageSize: number,
  filter: WithdrawFilter,
): Promise<WithdrawsListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  appendFilters(params, filter);
  return apiJson<WithdrawsListResponse>(authorizedFetch, `/api/admin/withdraws?${params.toString()}`);
}

export async function fetchWithdrawStats(
  authorizedFetch: AuthorizedFetch,
  filter: WithdrawFilter,
): Promise<WithdrawStatsResponse> {
  const params = new URLSearchParams();
  appendFilters(params, filter);
  return apiJson<WithdrawStatsResponse>(authorizedFetch, `/api/admin/withdraws/stats?${params.toString()}`);
}

export async function exportWithdrawsDownload(
  authorizedFetch: AuthorizedFetch,
  filter: WithdrawFilter,
): Promise<{ blob: Blob; filename: string | null }> {
  const params = new URLSearchParams({
    delivery: 'download',
    format: 'csv',
  });
  appendFilters(params, filter);
  return apiDownload(authorizedFetch, `/api/admin/withdraws/export?${params.toString()}`);
}

export async function exportWithdrawsToBot(
  authorizedFetch: AuthorizedFetch,
  filter: WithdrawFilter,
): Promise<ExportBotResponse> {
  const params = new URLSearchParams({
    delivery: 'bot',
    format: 'csv',
  });
  appendFilters(params, filter);
  return apiJson<ExportBotResponse>(authorizedFetch, `/api/admin/withdraws/export?${params.toString()}`);
}

