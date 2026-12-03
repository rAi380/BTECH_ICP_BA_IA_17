import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], total: 0, itemCount: 0 });
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart({ items: [], total: 0, itemCount: 0 });
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/cart');
      setCart(res.data.data);
    } catch {
      setCart({ items: [], total: 0, itemCount: 0 });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = async (productId, qty = 1, variant = '') => {
    const res = await api.post('/cart/items', { productId, qty, variant: variant || '' });
    setCart(res.data.data);
    return res.data.data;
  };

  const updateItem = async (productId, qty, variant = '') => {
    const res = await api.patch(`/cart/items/${productId}`, { qty, variant: variant || '' });
    setCart(res.data.data);
    return res.data.data;
  };

  const removeItem = async (productId, variant = '') => {
    const res = await api.delete(`/cart/items/${productId}`, {
      params: variant ? { variant } : {},
    });
    setCart(res.data.data);
    return res.data.data;
  };

  const clearCart = async () => {
    const res = await api.delete('/cart');
    setCart(res.data.data);
    return res.data.data;
  };

  return (
    <CartContext.Provider
      value={{ cart, loading, refreshCart, addItem, updateItem, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
