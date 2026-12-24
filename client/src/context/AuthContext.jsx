import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getApiBaseUrl, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getAuthToken()));

  useEffect(() => {
    if (!getAuthToken() || !getApiBaseUrl()) {
      setLoading(false);
      return;
    }
    api('/auth/me')
      .then((payload) => setUser(payload.user))
      .catch(() => setAuthToken(''))
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    async login(credentials) {
      const payload = await api('/auth/login', { method: 'POST', body: credentials });
      setAuthToken(payload.token);
      setUser(payload.user);
      return payload.user;
    },
    async register(credentials) {
      const payload = await api('/auth/register', { method: 'POST', body: credentials });
      setAuthToken(payload.token);
      setUser(payload.user);
      return payload.user;
    },
    logout() {
      setAuthToken('');
      setUser(null);
    },
    updateUser(nextUser) {
      setUser(nextUser);
    }
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
