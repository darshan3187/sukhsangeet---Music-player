/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { clearTokens, getAccessToken, getRefreshToken, setAccessToken, setRefreshToken } from '../api/tokens';

export const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const normalizeUser = (user) => ({
  id: user?.id ?? null,
  username: user?.username || user?.firstName || user?.emailAddress || 'User',
  email: user?.email || user?.primaryEmailAddress?.emailAddress || '',
  avatar_url: user?.avatar_url || user?.imageUrl || null,
});

const isAuthErrorStatus = (status) => status === 401 || status === 403;

const rawClerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const hasClerkKey = Boolean(
  rawClerkKey &&
  rawClerkKey.startsWith('pk_') &&
  !rawClerkKey.includes('dummy')
);

// Check if user has an existing Clerk session cookie or local auth token
const checkExistingSession = () => {
  if (typeof window === 'undefined') return false;
  try {
    const cookies = document.cookie || '';
    if (cookies.includes('__client_uat') || cookies.includes('__session') || cookies.includes('__clerk')) {
      return true;
    }
    if (getAccessToken() || getRefreshToken()) {
      return true;
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) || '';
      if (key.includes('clerk')) return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
};

const isAuthRoutePath = (pathname) => {
  if (!pathname) return false;
  return pathname.startsWith('/login') || pathname.startsWith('/register') || pathname.startsWith('/find-music');
};

// Lazy loaded Clerk Auth Provider chunk
const LazyClerkAuthProvider = lazy(() => import('./ClerkAuthProvider'));

// Lightweight Local Auth Provider (fallback & pre-interaction baseline)
export const LocalAuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback((payload) => {
    if (!payload?.access || !payload?.refresh || !payload?.user) {
      throw new Error('Invalid auth payload');
    }

    setAccessToken(payload.access);
    setRefreshToken(payload.refresh);
    setUser(normalizeUser(payload.user));
  }, []);

  const clearSession = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const login = useCallback(async (email, password) => {
    const api = (await import('../api/axios')).default;
    const response = await api.post('/auth/login/', { email, password });
    applySession(response.data);
    return response.data;
  }, [applySession]);

  const register = useCallback(async (username, email, password) => {
    const api = (await import('../api/axios')).default;
    const response = await api.post('/auth/register/', { username, email, password });
    applySession(response.data);
    return response.data;
  }, [applySession]);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        const api = (await import('../api/axios')).default;
        await api.post('/auth/logout/', { refresh: refreshToken });
      }
    } catch {
      // Ignore
    } finally {
      clearSession();
      navigate('/', { replace: true });
    }
  }, [clearSession, navigate]);

  useEffect(() => {
    let cleanup = null;
    import('../api/axios').then(({ setAuthFailureHandler }) => {
      setAuthFailureHandler(() => {
        clearSession();
        navigate('/login', { replace: true });
      });
      cleanup = () => setAuthFailureHandler(null);
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, [clearSession, navigate]);

  useEffect(() => {
    let isActive = true;

    const hydrateUser = async () => {
      const accessToken = getAccessToken();
      if (!accessToken) {
        if (isActive) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const api = (await import('../api/axios')).default;
        const response = await api.get('/auth/me/');
        if (!isActive) return;
        setUser(normalizeUser(response.data));
      } catch (error) {
        if (!isActive) return;
        if (isAuthErrorStatus(error?.response?.status)) {
          clearSession();
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    hydrateUser();

    return () => {
      isActive = false;
    };
  }, [clearSession]);

  const value = useMemo(() => ({
    user,
    login,
    register,
    logout,
    isAuthenticated: Boolean(user || getAccessToken() || getRefreshToken()),
    isLoading,
    getClerkToken: async () => null,
  }), [isLoading, login, logout, register, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const AuthProvider = ({ children }) => {
  const location = useLocation();
  const isCurrentAuthRoute = isAuthRoutePath(location?.pathname);
  const [interactedOrIdle, setInteractedOrIdle] = useState(false);

  const shouldLoadClerk = hasClerkKey && (isCurrentAuthRoute || interactedOrIdle || checkExistingSession());

  useEffect(() => {
    if (!hasClerkKey || shouldLoadClerk) return;

    // Trigger on user interaction (tap, scroll, mouse, key)
    const trigger = () => setInteractedOrIdle(true);
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, trigger, { once: true, passive: true }));

    // Or trigger after an idle delay so Clerk warms up in background
    let idleId;
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(() => setInteractedOrIdle(true), { timeout: 4000 });
    } else {
      idleId = setTimeout(() => setInteractedOrIdle(true), 4000);
    }

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, trigger));
      if ('cancelIdleCallback' in window && typeof idleId === 'number') {
        window.cancelIdleCallback(idleId);
      } else {
        clearTimeout(idleId);
      }
    };
  }, [shouldLoadClerk]);

  if (shouldLoadClerk) {
    return (
      <Suspense fallback={<LocalAuthProvider>{children}</LocalAuthProvider>}>
        <LazyClerkAuthProvider publishableKey={rawClerkKey}>
          {children}
        </LazyClerkAuthProvider>
      </Suspense>
    );
  }

  return <LocalAuthProvider>{children}</LocalAuthProvider>;
};
