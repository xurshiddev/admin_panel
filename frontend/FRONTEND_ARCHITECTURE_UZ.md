# Frontend Arxitektura va Page Yozish Qollanmasi (UZ)

Bu frontend hozir Telegram Mini App ichida ishlaydi, lekin UI qatlami to'liq MUI asosiga ko'chirilgan.

## 1) Hozirgi arxitektura oqimi

1. `src/index.tsx`
- Telegram UI global style yuklanadi.
- `retrieveLaunchParams()` bilan Telegram context olinadi.
- `init()` chaqiriladi, keyin `Root` render qilinadi.
- Telegramdan tashqarida ishga tushirish uchun `mockEnv.ts` import qilingan.

2. `src/init.ts`
- `@tma.js/sdk-react` initialize va mount jarayonlari.
- `backButton`, `initData`, `themeParams`, `miniApp`, `viewport` configure qilinadi.
- `debug=true` bo'lsa `eruda` yuklanadi.

3. `src/components/Root.tsx`
- `ErrorBoundary` bilan appni oralgan.
- `AuthProvider` orqali JWT session holati boshqariladi.
- Ichida faqat `<App />` render bo'ladi.

4. `src/components/App.tsx`
- MUI `ThemeProvider` + `CssBaseline` bilan global theme.
- Auth holatlari uchun MUI-based loading/error screen.
- Auth bo'lganda `AdminShell` (`sidebar + topbar`) ichida `HashRouter` + `routes` ishlaydi.

5. `src/components/layout/AdminShell.tsx`
- Responsive drawer/sidebar (desktop permanent, mobile temporary).
- Topbar, current page title, user badge.
- App ichidagi asosiy navigatsiya shu componentda.

6. `src/navigation/routes.tsx`
- Barcha route shu faylda.
- Hozir: `/`, `/users`, `/apps`, `/settings`, `/referalls`.
- Har route `title`, `description`, `nav` maydonlari bilan shell navigatsiyasiga ulanadi.

7. `src/pages/*`
- Har bir page papkasida 3 qatlam bor:
  - `types.ts`: faqat TypeScript interfeyslar.
  - `api.ts`: pagega tegishli API chaqiriqlari.
  - `*Page.tsx`: UI va local state.
- Misollar:
  - `src/pages/UsersPage/{types.ts, api.ts, UsersPage.tsx}`
  - `src/pages/AppsPage/{types.ts, api.ts, AppsPage.tsx}`
  - `src/pages/SettingsPage/{types.ts, api.ts, SettingsPage.tsx}`
  - `src/pages/ReferallsPage/{types.ts, api.ts, ReferallsPage.tsx}`
  - `src/pages/IndexPage/{types.ts, api.ts, IndexPage.tsx}`

## 2) Tozalangan narsalar (template'dan olib tashlangan)

Quyidagilar projectdan olib tashlandi:
- `@tonconnect/ui-react` va `TonConnectUIProvider`
- `TONConnectPage`
- `InitDataPage`, `LaunchParamsPage`, `ThemeParamsPage`
- `DisplayData/*`, `RGB/*`
- `src/helpers/publicUrl.ts`
- `src/pages/IndexPage/ton.svg`

Bu tozalashdan keyin app ancha tushunarli bo'ldi: faqat Telegram init + real page oqimi qoldi.

## 3) UI qoidasi (MUI-first)

Amaldagi yondashuv:
- Telegram SDK faqat integratsiya/auth/theme signal uchun ishlatiladi.
- Vizual qatlam to'liq MUI (`Paper`, `Stack`, `Table`, custom charts, responsive drawer).
- `Page` komponenti faqat sahifa konteyneri; Telegram `List/Section/Cell` ishlatilmaydi.

## 4) Yangi page yaratish standarti

### Step 1: papka va fayllar

Masalan: `src/pages/ReportsPage/` ichida:
- `types.ts`
- `api.ts`
- `ReportsPage.tsx`

`types.ts`:

```ts
export interface Report {
  id: number;
  title: string;
}
```

`api.ts`:

```ts
import type { AuthorizedFetch } from '@/api/client';
import { apiJson } from '@/api/client';
import type { Report } from './types';

export function fetchReports(authorizedFetch: AuthorizedFetch): Promise<Report[]> {
  return apiJson<Report[]>(authorizedFetch, '/api/reports');
}
```

`ReportsPage.tsx`:

```tsx
import type { FC } from 'react';
import { useEffect, useState } from 'react';
import { List, Section, Cell } from '@telegram-apps/telegram-ui';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';

import { useAuth } from '@/auth/AuthContext.tsx';
import { Page } from '@/components/Page.tsx';
import { fetchReports } from './api';
import type { Report } from './types';

type Status = 'idle' | 'loading' | 'success' | 'error';

export const ReportsPage: FC = () => {
  const { authorizedFetch } = useAuth();
  const [status, setStatus] = useState<Status>('idle');
  const [items, setItems] = useState<Report[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus('loading');

    fetchReports(authorizedFetch)
      .then((d) => {
        setItems(Array.isArray(d) ? d : []);
        setStatus('success');
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Unknown error');
        setStatus('error');
      });
  }, [authorizedFetch]);

  return (
    <Page>
      <List>
        <Section header="Reports">
          <Cell readOnly subtitle="Backenddan reportlar ro'yxati.">
            Data
          </Cell>

          <Box px={2} pb={2}>
            {status === 'loading' && <CircularProgress size={24} />}
            {status === 'error' && <Alert severity="error">{error}</Alert>}

            {status === 'success' && items.length === 0 && (
              <Typography variant="body2">Ma'lumot topilmadi</Typography>
            )}

            {status === 'success' && items.map((r) => (
              <Typography key={r.id} variant="body2">
                #{r.id} - {r.title}
              </Typography>
            ))}
          </Box>
        </Section>
      </List>
    </Page>
  );
};
```

### Step 2: route ulash

`src/navigation/routes.tsx`:

```tsx
import { ReportsPage } from '@/pages/ReportsPage/ReportsPage';

export const routes = [
  { path: '/', Component: IndexPage },
  { path: '/users', Component: UsersPage, title: 'Users' },
  { path: '/reports', Component: ReportsPage, title: 'Reports' },
];
```

### Step 3: indexdan link qo'shish

`src/pages/IndexPage/IndexPage.tsx` ichida:

```tsx
<Link to="/reports">
  <Cell subtitle="Hisobotlar sahifasi">Reports</Cell>
</Link>
```

### Step 4: har page uchun bir xil state pattern

Minimal state checklist:
- `loading`
- `error`
- `empty`
- `success`

Qoida:
- API chaqiriq kodini `api.ts` dan tashqarida yozmang.
- Interfeyslarni `types.ts` ga yozing, `*Page.tsx` ichida qayta yozmang.
- `*Page.tsx` faqat UI va user interactionni boshqarsin.

## 5) Keraksiz narsalarni keyin ham qisqartirish mumkin

Agar siz productionda Telegram ichida ishlatsangiz va local browser mock kerak bo'lmasa:
- `src/mockEnv.ts` ni olib tashlash mumkin.

Agar mobil debug console ishlatmasangiz:
- `eruda` dependency va `init.ts` dagi dynamic importni olib tashlash mumkin.

Agar GitHub Pages deploy qilmasangiz:
- `homepage`, `deploy`, `predeploy`, `gh-pages` ni olib tashlash mumkin.

## 6) Tavsiya etilgan keyingi real page'lar

1. `UsersPage`ni CRUDga o'tkazish: list, search, pagination, block/unblock action.
2. `StatsPage`: KPI kartalar + timeframe filter.
3. `SettingsPage`: bot/admin sozlamalari va feature flaglar.

Har uchalasida ham bir xil API/state pattern ishlating.
