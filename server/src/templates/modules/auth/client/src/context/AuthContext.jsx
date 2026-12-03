import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('store_user') || 'null');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('store_token');
    if (!token || user) return;
    setLoading(true);
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.data.user);
        localStorage.setItem('store_user', JSON.stringify(res.data.data.user));
      })
      .catch(() => {
        localStorage.removeItem('store_token');
        localStorage.removeItem('store_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: nextUser, token } = res.data.data;
    localStorage.setItem('store_token', token);
    localStorage.setItem('store_user', JSON.stringify(nextUser));
    setUser(nextUser);
    return nextUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { user: nextUser, token } = res.data.data;
    localStorage.setItem('store_token', token);
    localStorage.setItem('store_user', JSON.stringify(nextUser));
    setUser(nextUser);
    return nextUser;
  };

  const logout = () => {
    localStorage.removeItem('store_token');
    localStorage.removeItem('store_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
