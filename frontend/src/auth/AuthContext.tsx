import type { PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initData, useSignal } from '@tma.js/sdk-react';

import type { AuthorizedFetch } from '@/api/client';

const TOKEN_KEY = 'admin_access_token';
const TOKEN_EXP_KEY = 'admin_access_token_exp';
const USER_KEY = 'admin_auth_user';

type AuthStatus = 'loading' | 'authenticated' | 'error';

export interface AuthUser {
  user_id: number;
  first_name?: string | null;
  username?: string | null;
}

interface AuthResponse {
  success: boolean;
  access_token: string;
  expires_in: number;
  user: AuthUser;
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  token: string | null;
  error: string | null;
  authorizedFetch: AuthorizedFetch;
  logout: (reason?: string) => void;
  reauth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadSavedAuth(): { token: string; exp: number; user: AuthUser | null } | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const expRaw = sessionStorage.getItem(TOKEN_EXP_KEY);
  const userRaw = sessionStorage.getItem(USER_KEY);

  if (!token || !expRaw) return null;

  const exp = Number(expRaw);
  if (!Number.isFinite(exp)) return null;

  let user: AuthUser | null = null;
  if (userRaw) {
    try {
      user = JSON.parse(userRaw) as AuthUser;
    } catch {
      user = null;
    }
  }

  return { token, exp, user };
}

function clearSavedAuth(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_EXP_KEY);
  sessionStorage.removeItem(USER_KEY);
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return await response.json() as T;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const initDataRaw = useSignal(initData.raw);

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const authenticatingRef = useRef(false);
  const bootstrapAttemptedRef = useRef(false);

  const saveAuth = useCallback((nextToken: string, expiresIn: number, nextUser: AuthUser) => {
    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    sessionStorage.setItem(TOKEN_KEY, nextToken);
    sessionStorage.setItem(TOKEN_EXP_KEY, String(exp));
    sessionStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    tokenRef.current = nextToken;
    setToken(nextToken);
    setUser(nextUser);
    setError(null);
    setStatus('authenticated');
  }, []);

  const logout = useCallback((reason?: string) => {
    clearSavedAuth();
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setStatus('error');
    setError(reason ?? "Sessiya yakunlandi");
  }, []);

  const authenticate = useCallback(async (raw: string) => {
    if (authenticatingRef.current) return;

    authenticatingRef.current = true;
    setStatus('loading');
    setError(null);

    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const response = await fetch('/api/auth/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: raw }),
        signal: controller.signal,
      }).finally(() => window.clearTimeout(timeoutId));

      const payload = await parseJsonSafe<Partial<AuthResponse> & { detail?: unknown }>(response);
      const detail = payload && typeof payload === 'object' ? payload.detail : undefined;

      if (!response.ok || !payload?.success || !payload.access_token || !payload.user || !payload.expires_in) {
        const message = typeof detail === 'string'
          ? detail
          : "Auth xatosi";
        throw new Error(message);
      }

      saveAuth(payload.access_token, payload.expires_in, payload.user);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'AbortError'
          ? "Auth so'rovi vaqti tugadi. Internet/tunnelni tekshiring."
          : err instanceof Error
            ? err.message
            : "Auth xatosi";
      clearSavedAuth();
      tokenRef.current = null;
      setToken(null);
      setUser(null);
      setStatus('error');
      setError(message);
    } finally {
      authenticatingRef.current = false;
    }
  }, [saveAuth]);

  const reauth = useCallback(async () => {
    bootstrapAttemptedRef.current = true;
    clearSavedAuth();
    tokenRef.current = null;
    setToken(null);
    setUser(null);

    if (!initDataRaw) {
      setStatus('error');
      setError('initData topilmadi');
      return;
    }

    await authenticate(initDataRaw);
  }, [authenticate, initDataRaw]);

  useEffect(() => {
    if (bootstrapAttemptedRef.current) return;

    const saved = loadSavedAuth();
    if (saved && saved.exp > Math.floor(Date.now() / 1000)) {
      bootstrapAttemptedRef.current = true;
      tokenRef.current = saved.token;
      setToken(saved.token);
      setUser(saved.user);
      setError(null);
      setStatus('authenticated');
      return;
    }

    if (!initDataRaw) return;
    bootstrapAttemptedRef.current = true;
    void authenticate(initDataRaw);
  }, [authenticate, initDataRaw]);

  const authorizedFetch = useCallback<AuthorizedFetch>(async (input, init) => {
    const currentToken = tokenRef.current;
    if (!currentToken) {
      throw new Error('Auth token topilmadi');
    }

    const headers = new Headers(init?.headers ?? {});
    headers.set('Authorization', `Bearer ${currentToken}`);

    const response = await fetch(input, {
      ...init,
      headers,
    });

    if (response.status === 401) {
      logout('Sessiya tugadi. Qayta login qiling.');
    }

    return response;
  }, [logout]);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    user,
    token,
    error,
    authorizedFetch,
    logout,
    reauth,
  }), [status, user, token, error, authorizedFetch, logout, reauth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
