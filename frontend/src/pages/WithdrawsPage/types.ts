export interface WithdrawListItem {
  id: number;
  user_id: number;
  username: string | null;
  money: number;
  number: string;
  created_at: string | null;
}

export interface WithdrawsListResponse {
  items: WithdrawListItem[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface WithdrawStatsResponse {
  count: number;
  sum: number;
  avg: number;
  unique_users: number;
}

export interface ExportBotResponse {
  success: boolean;
  detail: string;
}

