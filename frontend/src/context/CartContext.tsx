import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CartEntry, Product } from '../types';

const CART_STORAGE_KEY = 'take_ownership_cart_v1';

interface CartContextValue {
  entries: CartEntry[];
  totalUnits: number;
  getQuantity: (productId: string) => number;
  addToCart: (product: Product, quantity: number) => void;
  setItemQuantity: (productId: string, quantity: number, maxStock?: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadStoredEntries(): CartEntry[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartEntry =>
          typeof item?.productId === 'string' &&
          typeof item?.quantity === 'number' &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0
      )
      .map((item) => ({ productId: item.productId, quantity: item.quantity }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>(() => loadStoredEntries());

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota issues
    }
  }, [entries]);

  const totalUnits = useMemo(
    () => entries.reduce((sum, item) => sum + item.quantity, 0),
    [entries]
  );

  const getQuantity = (productId: string) =>
    entries.find((item) => item.productId === productId)?.quantity ?? 0;

  const addToCart = (product: Product, quantity: number) => {
    if (product.stock <= 0 || quantity <= 0) return;
    setEntries((prev) => {
      const existing = prev.find((e) => e.productId === product.id);
      const currentQty = existing?.quantity ?? 0;
      const nextQty = Math.min(product.stock, currentQty + quantity);
      if (nextQty <= 0) return prev;
      if (existing) {
        return prev.map((e) =>
          e.productId === product.id ? { ...e, quantity: nextQty } : e
        );
      }
      return [...prev, { productId: product.id, quantity: nextQty }];
    });
  };

  const setItemQuantity = (productId: string, quantity: number, maxStock?: number) => {
    if (quantity <= 0) {
      setEntries((prev) => prev.filter((e) => e.productId !== productId));
      return;
    }
    const clamped =
      typeof maxStock === 'number' ? Math.min(Math.max(1, quantity), maxStock) : Math.max(1, quantity);
    if (clamped <= 0) {
      setEntries((prev) => prev.filter((e) => e.productId !== productId));
      return;
    }
    setEntries((prev) =>
      prev.map((e) => (e.productId === productId ? { ...e, quantity: clamped } : e))
    );
  };

  const removeFromCart = (productId: string) => {
    setEntries((prev) => prev.filter((e) => e.productId !== productId));
  };

  const clearCart = () => {
    setEntries([]);
  };

  const value: CartContextValue = {
    entries,
    totalUnits,
    getQuantity,
    addToCart,
    setItemQuantity,
    removeFromCart,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
