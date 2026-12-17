import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "loading" until we know whether a stored token is still valid.
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'ready');
  const [sessionError, setSessionError] = useState('');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Restore the session on page load. Only a 401 means the token is bad; if the
  // server is just unreachable we keep the token and let the user retry.
  const loadSession = useCallback(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(({ user: me }) => {
        setUser(me);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.status === 401) {
          tokenStore.clear();
          setStatus('ready');
        } else {
          setSessionError(err.message);
          setStatus('error');
        }
      });
  }, []);

  useEffect(loadSession, [loadSession]);

  const retrySession = useCallback(() => {
    setStatus('loading');
    setSessionError('');
    loadSession();
  }, [loadSession]);

  // The API client fires this when the server rejects our token.
  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const handleAuth = useCallback(({ token, user: signedIn }) => {
    tokenStore.set(token);
    setUser(signedIn);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isReady: status === 'ready',
      sessionError: status === 'error' ? sessionError : '',
      retrySession,
      login: async (credentials) => handleAuth(await authApi.login(credentials)),
      register: async (details) => handleAuth(await authApi.register(details)),
      logout,
    }),
    [user, status, sessionError, retrySession, handleAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
