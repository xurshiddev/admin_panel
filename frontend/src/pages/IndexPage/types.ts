export interface VoteSnapshot {
  total: number;
  voted: number;
  pending: number;
  deleted: number;
}

export interface MetricsOverviewResponse {
  users_count: number;
  users_today_count: number;
  apps_total: number;
  apps_active: number;
  apps_inactive: number;
  panel: {
    money: number;
    referall_money: number;
    minimal_withdraw: number;
    bot_status: boolean;
  };
  votes: VoteSnapshot;
  today: VoteSnapshot;
  yesterday: VoteSnapshot;
}

export interface VotesTimeseriesPoint {
  date: string;
  total: number;
  voted: number;
  pending: number;
  deleted: number;
}

export interface UsersTimeseriesPoint {
  date: string;
  users: number;
}

export interface ActivityItem {
  type: string;
  title: string;
  subtitle: string;
  created_at: string | null;
}

export interface ActivityRecentResponse {
  items: ActivityItem[];
}

export interface MahallaOverviewRow {
  application_id: string;
  title: string;
  is_active: boolean;
  total: number;
  voted: number;
  pending: number;
  deleted: number;
  today_total: number;
}

export interface FinanceSnapshot {
  paid_total_30d: number;
  paid_today: number;
  avg_withdraw_7d: number;
  pending_liability_estimate: number;
}

export interface PayoutTimeseriesPoint {
  date: string;
  count: number;
  sum: number;
}

export interface DashboardAlertItem {
  code: string;
  severity: 'info' | 'warning' | 'critical' | string;
  title: string;
  description: string;
  value?: number | null;
}

export interface DashboardData {
  overview: MetricsOverviewResponse;
  finance: FinanceSnapshot;
  trends: {
    votes_14d: VotesTimeseriesPoint[];
    users_14d: UsersTimeseriesPoint[];
    payouts_14d: PayoutTimeseriesPoint[];
  };
  mahallalar_top: MahallaOverviewRow[];
  alerts: DashboardAlertItem[];
  activity: ActivityItem[];
}
