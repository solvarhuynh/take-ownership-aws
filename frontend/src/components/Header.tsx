import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Moon, Shield, ShoppingBag, Sun } from 'lucide-react';
import { useCart } from '../context/CartContext';

const THEME_KEY = 'take_ownership_theme';

export function Header() {
  const { totalUnits } = useCart();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [popping, setPopping] = useState(false);
  const prevUnits = useRef(totalUnits);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (totalUnits !== prevUnits.current) {
      prevUnits.current = totalUnits;
      setPopping(true);
      const t = window.setTimeout(() => setPopping(false), 360);
      return () => window.clearTimeout(t);
    }
  }, [totalUnits]);

  return (
    <div className="header-wrap">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>
      <header className="site-header" data-testid="site-header">
        <NavLink to="/" className="brand-link" data-testid="header-brand-link">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Take Ownership</span>
        </NavLink>

        <nav className="nav-menu-group" aria-label="Điều hướng chính">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            data-testid="nav-store-link"
          >
            Cửa hàng
          </NavLink>
          <NavLink
            to="/orders/lookup"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            data-testid="nav-lookup-link"
          >
            Tra cứu đơn
          </NavLink>

          <div className="admin-nav-pill" aria-label="Khu vực quản trị">
            <span className="admin-nav-label">
              <Shield size={13} aria-hidden="true" />
              <span>Quản trị</span>
            </span>
            <NavLink
              to="/admin/products"
              className={({ isActive }) => `nav-link nav-link-compact${isActive ? ' active' : ''}`}
              data-testid="nav-admin-products-link"
            >
              Sản phẩm
            </NavLink>
            <NavLink
              to="/admin/orders"
              className={({ isActive }) => `nav-link nav-link-compact${isActive ? ' active' : ''}`}
              data-testid="nav-admin-orders-link"
            >
              Đơn hàng
            </NavLink>
          </div>
        </nav>

        <div className="header-actions">
          <NavLink to="/cart" className="cart-pill" data-testid="header-cart-link">
            <ShoppingBag size={16} aria-hidden="true" />
            <span>Giỏ hàng</span>
            <span
              className={`cart-count-badge${popping ? ' pop' : ''}`}
              data-testid="header-cart-count"
            >
              {totalUnits}
            </span>
          </NavLink>

          <button
            type="button"
            className="theme-toggle-btn"
            aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={darkMode ? 'Giao diện sáng' : 'Giao diện tối'}
            onClick={() => setDarkMode((prev) => !prev)}
            data-testid="theme-toggle-button"
          >
            {darkMode ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>
      </header>
    </div>
  );
}
