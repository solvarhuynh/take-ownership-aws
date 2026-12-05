import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  BatteryCharging,
  Check,
  ChevronDown,
  ChevronRight,
  Headphones,
  Laptop,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Truck,
  X,
} from 'lucide-react';
import { api } from '../api';
import { FeaturedDevice } from '../components/FeaturedDevice';
import { StoreFooter } from '../components/StoreFooter';
import { StoreProductCard } from '../components/StoreProductCard';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import { getCategoryLabel, getGradeMeaning, localizeApiError } from '../format';
import type { CategorySlug, GradeCode, Product } from '../types';

const CATEGORIES = [
  { slug: '', vi: 'Tất cả thiết bị', en: 'All devices', Icon: LayoutGrid },
  { slug: 'laptop', vi: 'Laptop', en: 'Laptops', Icon: Laptop },
  { slug: 'dien-thoai', vi: 'Điện thoại', en: 'Phones', Icon: Smartphone },
  { slug: 'may-tinh-bang', vi: 'Máy tính bảng', en: 'Tablets', Icon: Tablet },
  { slug: 'phu-kien', vi: 'Phụ kiện', en: 'Accessories', Icon: Headphones },
];
const GRADES: ('' | GradeCode)[] = ['', 'A', 'B', 'C', 'Parts'];
const SORT_OPTIONS = [
  { value: '', vi: 'Mặc định', en: 'Default order' },
  { value: 'price_asc', vi: 'Giá: thấp đến cao', en: 'Price: low to high' },
  { value: 'price_desc', vi: 'Giá: cao đến thấp', en: 'Price: high to low' },
  { value: 'battery_desc', vi: 'Pin: cao đến thấp', en: 'Battery: high to low' },
  { value: 'battery_asc', vi: 'Pin: thấp đến cao', en: 'Battery: low to high' },
];
const CONDITIONS: { code: GradeCode; vi: string; en: string }[] = [
  { code: 'A', vi: 'Gần như không có vết xước.', en: 'Almost no visible signs of wear.' },
  { code: 'B', vi: 'Có vết xước nhỏ, nhìn gần mới thấy.', en: 'Minor marks, noticeable up close.' },
  {
    code: 'C',
    vi: 'Có vết trầy hoặc cấn rõ trên vỏ.',
    en: 'Visible scratches or dents on the casing.',
  },
  {
    code: 'Parts',
    vi: 'Có bộ phận hỏng, bán lấy linh kiện.',
    en: 'Has a faulty component, sold for spare parts.',
  },
];

export function HomePage() {
  const { hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, getQuantity } = useCart();
  const { lang, tx } = useI18n();
  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';
  const grade = searchParams.get('grade') ?? '';
  const sort = searchParams.get('sort') ?? '';
  const onlyInStock = searchParams.get('in_stock') === '1';
  const onlyGoodBattery = searchParams.get('min_battery') === '85';
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [toastName, setToastName] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const catalogRef = useRef<HTMLElement>(null);
  const conditionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (loading || catalogStatus === 'loading') return;
    const target =
      hash === '#condition-guide'
        ? conditionRef.current
        : hash === '#catalog-section'
          ? catalogRef.current
          : null;
    if (!target) return;
    const frame = window.requestAnimationFrame(() =>
      target.scrollIntoView({ behavior: 'instant', block: 'start' })
    );
    return () => window.cancelAnimationFrame(frame);
  }, [hash, loading, catalogStatus]);

  const updateParam = (key: string, value: string | null) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value?.trim()) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true }
    );
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setCatalogStatus('loading');
    api
      .listProducts()
      .then((list) => {
        if (!cancelled) {
          setCatalog(list);
          setCatalogStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) setCatalogStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listProducts({
        search: debouncedSearch,
        category,
        grade,
        sort,
        in_stock: onlyInStock,
        min_battery: onlyGoodBattery ? 85 : undefined,
      })
      .then((list) => {
        if (!cancelled) {
          setProducts(list);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, category, grade, sort, onlyInStock, onlyGoodBattery, reloadTick]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { '': catalog.length };
    for (const product of catalog) counts[product.category] = (counts[product.category] ?? 0) + 1;
    return counts;
  }, [catalog]);
  const gradeCounts = useMemo(() => {
    const base = category ? catalog.filter((p) => p.category === category) : catalog;
    const counts: Record<string, number> = { '': base.length };
    for (const product of base) counts[product.grade] = (counts[product.grade] ?? 0) + 1;
    return counts;
  }, [catalog, category]);
  const hasFilters = Boolean(
    search.trim() || category || grade || sort || onlyInStock || onlyGoodBattery
  );
  const activeCategoryTitle = category
    ? getCategoryLabel(category as CategorySlug, lang)
    : tx('Tất cả thiết bị', 'All devices');
  const scrollTo = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  };
  const selectCategory = (slug: string) => {
    updateParam('category', slug);
    scrollTo(catalogRef);
  };
  const clearFilters = () => setSearchParams({}, { replace: true });
  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    if (product.stock <= getQuantity(product.id)) return;
    addToCart(product, 1);
    setRecentlyAddedId(product.id);
    setToastName(product.name);
    window.setTimeout(
      () => setRecentlyAddedId((current) => (current === product.id ? null : current)),
      1200
    );
    window.setTimeout(
      () => setToastName((current) => (current === product.name ? null : current)),
      2600
    );
  };

  return (
    <div className="ref-home-root">
      <div className="container">
        <section className="store-introduction" aria-labelledby="store-heading">
          <div className="store-introduction-copy">
            <span className="store-tagline serif-accent">Take Ownership</span>
            <h1 id="store-heading">
              {tx('Máy cũ,\nlựa chọn mới.', 'Pre-owned.\nNew possibilities.')}
            </h1>
            <p>
              {tx(
                'Một chiếc máy phù hợp bắt đầu từ thông tin rõ ràng. Khám phá thiết bị tân trang với ngoại hình, pin và giá được ghi cụ thể.',
                'The right device starts with clear information. Explore refurbished tech with its condition, battery health and price up front.'
              )}
            </p>
            <div className="store-introduction-actions">
              <button
                type="button"
                className="ref-btn-midnight"
                onClick={() => scrollTo(catalogRef)}
              >
                {tx('Khám phá thiết bị', 'Explore devices')}
                <ChevronRight size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="store-text-button"
                onClick={() => scrollTo(conditionRef)}
              >
                {tx('Hiểu các mức ngoại hình', 'Understand condition grades')}
              </button>
            </div>
            <div className="store-shopping-notes">
              <span>
                <BatteryCharging size={18} aria-hidden="true" />
                {tx('Ghi rõ sức khỏe pin', 'Battery health listed')}
              </span>
              <span>
                <Truck size={18} aria-hidden="true" />
                {tx('Miễn phí giao từ 500.000 ₫', 'Free shipping from 500.000 ₫')}
              </span>
            </div>
          </div>
          <FeaturedDevice
            products={catalog}
            status={catalogStatus}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        </section>

        <section
          id="catalog-section"
          ref={catalogRef}
          className="store-catalog"
          aria-labelledby="catalog-heading"
        >
          <div className="store-catalog-heading">
            <div>
              <h2 id="catalog-heading" className="ref-section-heading">
                {tx('Tìm thiết bị của bạn', 'Find your next device')}
              </h2>
              <p>
                {tx('Chọn theo nhu cầu, xem rõ từng máy.', 'Choose what fits. Know what you get.')}
              </p>
            </div>
            <div className="store-search">
              <Search size={18} aria-hidden="true" />
              <input
                id="search-input"
                name="search"
                type="search"
                autoComplete="off"
                aria-label={tx('Tìm theo tên thiết bị', 'Search by device name')}
                placeholder={tx('Tìm tên thiết bị…', 'Search devices…')}
                value={search}
                onChange={(e) => updateParam('search', e.target.value)}
                data-testid="product-search-input"
              />
              {search && (
                <button
                  type="button"
                  aria-label={tx('Xoá từ khoá tìm kiếm', 'Clear search')}
                  onClick={() => updateParam('search', null)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="store-catalog-layout">
            <aside className="store-filters" aria-label={tx('Bộ lọc sản phẩm', 'Product filters')}>
              <div className="store-filter-heading">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <h3>{tx('Bộ lọc', 'Filters')}</h3>
              </div>
              <div className="store-filter-section" role="group" aria-labelledby="category-label">
                <h4 id="category-label">{tx('Danh mục', 'Categories')}</h4>
                <div className="store-category-list">
                  {CATEGORIES.map(({ slug, vi, en, Icon }) => (
                    <button
                      key={slug || 'all'}
                      type="button"
                      className={`store-category${category === slug ? ' is-active' : ''}`}
                      aria-pressed={category === slug}
                      onClick={() => updateParam('category', slug)}
                      data-testid={`category-pill-${slug || 'all'}`}
                    >
                      <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                      <span>{lang === 'en' ? en : vi}</span>
                      <span className="store-filter-count mono">{categoryCounts[slug] ?? 0}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="store-filter-section" role="group" aria-labelledby="grade-label">
                <h4 id="grade-label">{tx('Ngoại hình', 'Condition')}</h4>
                <div className="store-grade-list">
                  {GRADES.map((code) => (
                    <button
                      key={code || 'all'}
                      type="button"
                      className={`store-grade-filter${grade === code ? ' is-active' : ''}`}
                      aria-pressed={grade === code}
                      onClick={() => updateParam('grade', code)}
                      data-testid={`grade-pill-${code || 'all'}`}
                    >
                      <span
                        className={`store-filter-mark${code ? ` ref-dot-bg-${code}` : ''}`}
                        aria-hidden="true"
                      >
                        {grade === code && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span>
                        {code
                          ? `${code === 'Parts' ? '' : `${code} · `}${getGradeMeaning(code, lang)}`
                          : tx('Tất cả ngoại hình', 'All conditions')}
                      </span>
                      <span className="store-filter-count mono">{gradeCounts[code] ?? 0}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="store-filter-section store-quick-filters">
                <h4>{tx('Ưu tiên của bạn', 'Your preferences')}</h4>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyInStock}
                    onChange={() => updateParam('in_stock', onlyInStock ? null : '1')}
                    data-testid="quick-filter-in-stock"
                  />
                  <span>{tx('Chỉ hiện còn hàng', 'In stock only')}</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyGoodBattery}
                    onChange={() => updateParam('min_battery', onlyGoodBattery ? null : '85')}
                    data-testid="quick-filter-good-battery"
                  />
                  <span>{tx('Pin từ 85%', 'Battery 85% or more')}</span>
                </label>
              </div>
              {hasFilters && (
                <button type="button" className="store-reset-button" onClick={clearFilters}>
                  <X size={14} aria-hidden="true" />
                  {tx('Xoá bộ lọc', 'Clear filters')}
                </button>
              )}
            </aside>

            <div className="store-results" aria-busy={loading || search !== debouncedSearch}>
              <div className="store-results-toolbar">
                <p role="status">
                  <strong>{activeCategoryTitle}</strong>
                  <span>
                    {loading
                      ? tx('Đang tải…', 'Loading…')
                      : error
                        ? tx('Chưa tải được dữ liệu', 'Could not load devices')
                        : tx(`${products.length} sản phẩm`, `${products.length} products`)}
                  </span>
                </p>
                <div className="store-sort">
                  <label htmlFor="product-sort">{tx('Sắp xếp', 'Sort by')}</label>
                  <div>
                    <select
                      id="product-sort"
                      value={sort}
                      onChange={(e) => updateParam('sort', e.target.value)}
                      data-testid="product-sort"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {lang === 'en' ? option.en : option.vi}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </div>
                </div>
              </div>
              {error && (
                <div className="alert-error store-error" role="alert">
                  <span>{localizeApiError(error, lang)}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setReloadTick((n) => n + 1)}
                  >
                    {tx('Tải lại', 'Retry')}
                  </button>
                </div>
              )}
              {loading ? (
                <div
                  className="ref-product-grid store-product-grid"
                  aria-label={tx('Đang tải thiết bị', 'Loading devices')}
                >
                  {Array.from({ length: 6 }, (_, idx) => (
                    <div key={idx} className="skeleton-card">
                      <div className="skeleton-block store-skeleton-photo" />
                      <div className="skeleton-block" style={{ height: 18, width: '60%' }} />
                      <div className="skeleton-block" style={{ height: 30 }} />
                    </div>
                  ))}
                </div>
              ) : error ? null : products.length === 0 ? (
                <div className="store-empty panel" data-testid="empty-product-state">
                  <Search size={28} aria-hidden="true" />
                  <h3>{tx('Chưa tìm thấy thiết bị phù hợp', 'No matching devices')}</h3>
                  <p>
                    {tx(
                      'Thử tên khác hoặc bỏ bớt bộ lọc để xem thêm sản phẩm.',
                      'Try a different name or remove a filter to see more devices.'
                    )}
                  </p>
                  {hasFilters && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={clearFilters}
                      data-testid="reset-filters-button"
                    >
                      {tx('Xoá bộ lọc', 'Clear filters')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="ref-product-grid store-product-grid" data-testid="product-grid">
                  {products.map((product) => (
                    <StoreProductCard
                      key={product.id}
                      product={product}
                      inCartQty={getQuantity(product.id)}
                      isJustAdded={recentlyAddedId === product.id}
                      onQuickAdd={handleQuickAdd}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          id="condition-guide"
          ref={conditionRef}
          className="ref-condition-section"
          aria-labelledby="condition-heading"
        >
          <div className="store-condition-heading">
            <h2 id="condition-heading" className="ref-section-heading">
              {tx('Cùng một cách hiểu về máy cũ.', 'Know your condition grades.')}
            </h2>
            <p>
              {tx(
                'Ngoại hình và sức khỏe pin được ghi riêng. Chọn một mức để xem thiết bị tương ứng.',
                'Appearance and battery health are listed separately. Select a grade to explore matching devices.'
              )}
            </p>
          </div>
          <div className="ref-condition-grid">
            {CONDITIONS.map((condition) => (
              <button
                key={condition.code}
                type="button"
                className={`ref-condition-card${grade === condition.code ? ' is-active' : ''}`}
                aria-pressed={grade === condition.code}
                onClick={() => {
                  updateParam('grade', grade === condition.code ? null : condition.code);
                  scrollTo(catalogRef);
                }}
              >
                <div className={`store-condition-title ref-dot-tone-${condition.code}`}>
                  <span className={`store-condition-code ref-grade-${condition.code}`}>
                    {condition.code}
                  </span>
                  <h3>{getGradeMeaning(condition.code, lang)}</h3>
                </div>
                <p className="ref-condition-desc">{lang === 'en' ? condition.en : condition.vi}</p>
                <span className="ref-condition-count">
                  {tx('Xem thiết bị', 'Browse devices')}
                  <ChevronRight size={15} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <StoreFooter
        onSelectCategory={selectCategory}
        onScrollToGrades={() => scrollTo(conditionRef)}
      />
      {toastName && (
        <div className="glass-toast" role="status" data-testid="quick-add-toast">
          <Check size={16} color="var(--sea-green-dark-text)" aria-hidden="true" />
          <span>{tx(`Đã thêm ${toastName} vào giỏ`, `Added ${toastName} to cart`)}</span>
          <Link to="/cart" className="btn btn-primary btn-sm">
            {tx('Mở giỏ', 'View cart')}
          </Link>
        </div>
      )}
    </div>
  );
}
