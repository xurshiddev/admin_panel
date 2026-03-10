export interface AppItem {
  id: number;
  application_id: string;
  bot_url: string;
  is_active: boolean;
  title: string;
}

export interface AppsListResponse {
  items: AppItem[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface ExportBotResponse {
  success: boolean;
  detail: string;
}

export interface AppStatsResponse {
  application_id: string;
  stats: {
    total: number;
    total_voted: number;
    total_not_voted: number;
    deleted_count: number;
    today: { total: number; voted: number; not_voted: number; deleted: number };
    yesterday: { total: number; voted: number; not_voted: number; deleted: number };
  };
}

export interface AppTimeseriesPoint {
  date: string;
  total: number;
  voted: number;
  pending: number;
  deleted: number;
}
