import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, Moon, ShoppingBag, Sun } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';

const THEME_KEY = 'take_ownership_theme';

export function Header() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const { totalUnits } = useCart();
  const { lang, toggleLang, tx } = useI18n();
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
        {tx('Chuyển đến nội dung chính', 'Skip to main content')}
      </a>
      <header
        className={`site-header${isAdmin ? ' is-admin-header' : ''}`}
        data-testid="site-header"
      >
        <NavLink
          to={isAdmin ? '/admin/products' : '/'}
          className="brand-link"
          data-testid="header-brand-link"
        >
          <span className={`brand-mark${isAdmin ? ' admin-mark' : ''}`} aria-hidden="true" />
          <span className="brand-name">Take Ownership</span>
          {isAdmin && (
            <span className="admin-mode-chip" data-testid="admin-mode-badge">
              {tx('Quản trị', 'Admin')}
            </span>
          )}
        </NavLink>

        <span className="header-divider" aria-hidden="true" />

        <nav
          className="nav-menu-group"
          aria-label={
            isAdmin
              ? tx('Điều hướng quản trị', 'Admin navigation')
              : tx('Điều hướng cửa hàng', 'Store navigation')
          }
        >
          {isAdmin ? (
            <>
              <NavLink
                to="/admin/products"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                data-testid="nav-admin-products-link"
              >
                {tx('Sản phẩm', 'Products')}
              </NavLink>
              <NavLink
                to="/admin/orders"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                data-testid="nav-admin-orders-link"
              >
                {tx('Đơn hàng', 'Orders')}
              </NavLink>
            </>
          ) : (
            <>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                data-testid="nav-store-link"
              >
                {tx('Cửa hàng', 'Store')}
              </NavLink>
              <NavLink
                to="/orders/lookup"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                data-testid="nav-lookup-link"
              >
                {tx('Tra cứu đơn', 'Order Lookup')}
              </NavLink>
            </>
          )}
        </nav>

        <span className="header-divider" aria-hidden="true" />

        <div className="header-actions">
          {isAdmin ? (
            <NavLink
              to="/"
              className="cart-pill store-return-pill"
              data-testid="portal-store-link"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span className="portal-return-label">{tx('Về cửa hàng', 'Storefront')}</span>
            </NavLink>
          ) : (
            <NavLink to="/cart" className="cart-pill" data-testid="header-cart-link">
              <ShoppingBag size={15} aria-hidden="true" />
              <span className="cart-label">{tx('Giỏ hàng', 'Cart')}</span>
              <span
                className={`cart-count-badge${popping ? ' pop' : ''}`}
                data-testid="header-cart-count"
              >
                {totalUnits}
              </span>
            </NavLink>
          )}

          <button
            type="button"
            className="lang-toggle-btn"
            aria-label={tx('Chuyển sang tiếng Anh', 'Switch to Vietnamese')}
            title={tx('Chuyển sang tiếng Anh', 'Switch to Vietnamese')}
            onClick={toggleLang}
            data-testid="lang-toggle-button"
          >
            <span lang="vi" className={`lang-option${lang === 'vi' ? ' lang-active' : ''}`} aria-hidden="true">VI</span>
            <span className="lang-separator" aria-hidden="true">/</span>
            <span lang="en" className={`lang-option${lang === 'en' ? ' lang-active' : ''}`} aria-hidden="true">EN</span>
          </button>

          <button
            type="button"
            className="theme-toggle-btn"
            aria-label={
              darkMode
                ? tx('Chuyển sang giao diện sáng', 'Switch to light mode')
                : tx('Chuyển sang giao diện tối', 'Switch to dark mode')
            }
            title={
              darkMode
                ? tx('Giao diện sáng', 'Light mode')
                : tx('Giao diện tối', 'Dark mode')
            }
            onClick={() => setDarkMode((prev) => !prev)}
            data-testid="theme-toggle-button"
          >
            {darkMode ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          </button>

          {!isAdmin && (
            <>
              <span className="header-divider action-divider" aria-hidden="true" />
              <NavLink
                to="/admin/products"
                className="portal-switch-btn"
                aria-label={tx('Mở trang quản trị', 'Open admin portal')}
                title={tx('Mở trang quản trị', 'Open admin portal')}
                data-testid="portal-admin-link"
              >
                <LayoutDashboard size={15} aria-hidden="true" />
                <span className="portal-switch-label">{tx('Quản trị', 'Admin')}</span>
              </NavLink>
            </>
          )}
        </div>
      </header>
    </div>
  );
}
