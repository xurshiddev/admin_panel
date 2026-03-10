import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const IndexPage = lazy(async () => ({ default: (await import('@/pages/IndexPage/IndexPage')).IndexPage }));
const UsersPage = lazy(async () => ({ default: (await import('@/pages/UsersPage/UsersPage')).UsersPage }));
const AppsPage = lazy(async () => ({ default: (await import('@/pages/AppsPage/AppsPage')).AppsPage }));
const SettingsPage = lazy(async () => ({ default: (await import('@/pages/SettingsPage/SettingsPage')).SettingsPage }));
const ReferallsPage = lazy(async () => ({ default: (await import('@/pages/ReferallsPage/ReferallsPage')).ReferallsPage }));
const WithdrawsPage = lazy(async () => ({ default: (await import('@/pages/WithdrawsPage/WithdrawsPage')).WithdrawsPage }));

interface Route {
  path: string;
  Component: LazyExoticComponent<ComponentType>;
  title: string;
  description?: string;
  nav?: boolean;
}

export const routes: Route[] = [
  {
    path: '/',
    Component: IndexPage,
    title: 'Dashboard',
    description: 'KPI, trendlar va activity',
    nav: true,
  },
  {
    path: '/users',
    Component: UsersPage,
    title: 'Users',
    description: 'Qidiruv, export va status',
    nav: true,
  },
  {
    path: '/apps',
    Component: AppsPage,
    title: 'Mahallalar',
    description: 'Mahallalar, status va stats',
    nav: true,
  },
  {
    path: '/referalls',
    Component: ReferallsPage,
    title: 'Referalls',
    description: 'Referal linklar va natijalar',
    nav: true,
  },
  {
    path: '/settings',
    Component: SettingsPage,
    title: 'Settings',
    description: 'Panel boshqaruvi',
    nav: true,
  },
  {
    path: '/withdraws',
    Component: WithdrawsPage,
    title: 'Withdraws',
    description: 'Tarix va statistik monitoring',
    nav: true,
  },
];
