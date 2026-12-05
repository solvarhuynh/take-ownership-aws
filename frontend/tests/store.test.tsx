import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  calculateShipping,
  formatMoney,
  validateCheckoutFields,
} from '../src/format';
import { GradeBadge } from '../src/components/GradeBadge';
import { BatteryBar } from '../src/components/BatteryBar';
import { CartProvider, useCart } from '../src/context/CartContext';
import { Header } from '../src/components/Header';
import type { Product } from '../src/types';

const SAMPLE_LAPTOP: Product = {
  id: 'd01',
  name: 'MacBook Air M1',
  category: 'laptop',
  grade: 'A',
  battery: 92,
  price: 14900000,
  stock: 4,
  image: 'images/macbook-air-m1.jpg',
  description: '8 GB RAM, 256 GB SSD.',
};

function CartHarness() {
  const { addToCart, setItemQuantity } = useCart();
  return (
    <div>
      <Header />
      <button type="button" onClick={() => addToCart(SAMPLE_LAPTOP, 2)}>
        Add Two
      </button>
      <button type="button" onClick={() => addToCart(SAMPLE_LAPTOP, 10)}>
        Add Ten
      </button>
      <button type="button" onClick={() => setItemQuantity('d01', 0)}>
        Clear Item
      </button>
    </div>
  );
}

describe('Money and shipping formatting', () => {
  it('formats VND integer amounts with dot separators and currency symbol', () => {
    expect(formatMoney(0)).toBe('0 ₫');
    expect(formatMoney(30000)).toBe('30.000 ₫');
    expect(formatMoney(190000)).toBe('190.000 ₫');
    expect(formatMoney(14900000)).toBe('14.900.000 ₫');
  });

  it('calculates shipping fee using the 500.000 VND threshold', () => {
    expect(calculateShipping(0)).toBe(30000);
    expect(calculateShipping(190000)).toBe(30000);
    expect(calculateShipping(499999)).toBe(30000);
    expect(calculateShipping(500000)).toBe(0);
    expect(calculateShipping(14900000)).toBe(0);
  });
});

describe('Checkout validation', () => {
  it('flags empty required fields', () => {
    const errors = validateCheckoutFields({
      name: '   ',
      phone: '',
      email: '',
      address: '',
    });
    expect(errors.name).toBeDefined();
    expect(errors.phone).toBeDefined();
    expect(errors.email).toBeDefined();
    expect(errors.address).toBeDefined();
  });

  it('rejects invalid phone numbers and invalid emails', () => {
    const errors = validateCheckoutFields({
      name: 'Tran Thi B',
      phone: '901234567',
      email: 'not-an-email',
      address: 'District 3, HCMC',
    });
    expect(errors.phone).toContain('10 chữ số');
    expect(errors.email).toContain('Email');
  });

  it('accepts valid customer checkout fields', () => {
    const errors = validateCheckoutFields({
      name: 'Tran Thi B',
      phone: '0901234567',
      email: 'tranthib@example.com',
      address: '45 Vo Van Tan, District 3, HCMC',
    });
    expect(Object.keys(errors)).toHaveLength(0);
  });
});

describe('Store UI components and cart state', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders condition grade badge with meaning and battery bar', () => {
    render(
      <div>
        <GradeBadge grade="A" showMeaning />
        <BatteryBar battery={92} />
      </div>
    );
    expect(screen.getByTestId('grade-badge-A')).toHaveTextContent('Loại A · Như mới');
    expect(screen.getByTestId('product-battery-value')).toHaveTextContent('92%');
  });

  it('counts every unit in header cart badge, caps at stock, and persists in localStorage', () => {
    const { unmount } = render(
      <MemoryRouter>
        <CartProvider>
          <CartHarness />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId('header-cart-count')).toHaveTextContent('0');

    fireEvent.click(screen.getByText('Add Two'));
    expect(screen.getByTestId('header-cart-count')).toHaveTextContent('2');

    // Stock is 4, so adding 10 caps total quantity at 4
    fireEvent.click(screen.getByText('Add Ten'));
    expect(screen.getByTestId('header-cart-count')).toHaveTextContent('4');

    // Unmount and remount to simulate browser refresh
    unmount();
    render(
      <MemoryRouter>
        <CartProvider>
          <Header />
        </CartProvider>
      </MemoryRouter>
    );
    expect(screen.getByTestId('header-cart-count')).toHaveTextContent('4');
  });
});
