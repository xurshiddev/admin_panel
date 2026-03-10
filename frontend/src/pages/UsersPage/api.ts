import type { AuthorizedFetch } from '@/api/client';
import { apiDownload, apiJson } from '@/api/client';

import type { ExportBotResponse, UserActivityResponse, UserUpdatePayload, UsersListResponse } from './types';

export async function fetchUsers(
  authorizedFetch: AuthorizedFetch,
  page: number,
  pageSize: number,
  search: string,
): Promise<UsersListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  if (search.trim()) {
    params.set('search', search.trim());
  }

  return apiJson<UsersListResponse>(authorizedFetch, `/api/admin/users?${params.toString()}`);
}

export async function exportUsersDownload(
  authorizedFetch: AuthorizedFetch,
  format: 'csv' | 'txt',
): Promise<{ blob: Blob; filename: string | null }> {
  const endpoint = `/api/admin/users/export?format=${format}&delivery=download`;
  return apiDownload(authorizedFetch, endpoint);
}

export async function exportUsersToBot(
  authorizedFetch: AuthorizedFetch,
  format: 'csv' | 'txt',
): Promise<ExportBotResponse> {
  const endpoint = `/api/admin/users/export?format=${format}&delivery=bot`;
  return apiJson<ExportBotResponse>(authorizedFetch, endpoint);
}

export async function patchUser(
  authorizedFetch: AuthorizedFetch,
  userId: number,
  payload: UserUpdatePayload,
): Promise<void> {
  await apiJson(authorizedFetch, `/api/admin/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchUserActivity(
  authorizedFetch: AuthorizedFetch,
  userId: number,
  limit = 20,
): Promise<UserActivityResponse> {
  return apiJson<UserActivityResponse>(authorizedFetch, `/api/admin/users/${userId}/activity?limit=${limit}`);
}
