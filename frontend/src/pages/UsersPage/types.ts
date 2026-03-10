export interface UserListItem {
  id: number;
  username: string | null;
  balance: number;
  referalls_count: number;
  is_active: boolean;
  referal_by: string | null;
  referrer_id?: number | null;
  created_at: string | null;
  updated_at?: string | null;
}

export interface UsersListResponse {
  items: UserListItem[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface ExportBotResponse {
  success: boolean;
  detail: string;
}

export interface UserUpdatePayload {
  is_active?: boolean;
  balance_set?: number;
  balance_delta?: number;
}

export interface UserNumberActivityItem {
  id: number;
  number: number;
  app_id: string | null;
  voted: boolean;
  referal: string | null;
  created_at: string | null;
}

export interface UserWithdrawActivityItem {
  id: number;
  money: number;
  number: string;
  created_at: string | null;
}

export interface UserActivityResponse {
  user: UserListItem;
  numbers: UserNumberActivityItem[];
  withdraws: UserWithdrawActivityItem[];
}
