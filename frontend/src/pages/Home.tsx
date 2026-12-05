import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BatteryCharging, Check, ChevronLeft, ChevronRight, ImageOff, Plus } from 'lucide-react';
import { api } from '../api';
import { BatteryBar } from '../components/BatteryBar';
import { BatteryRing } from '../components/BatteryRing';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import { getCategoryLabel, localizeApiError, resolveImageUrl } from '../format';
import type { Product } from '../types';

const CATEGORY_PILLS: { slug: string; vi: string; en: string }[] = [
  { slug: '', vi: 'Tất cả', en: 'All' },
  { slug: 'laptop', vi: 'Laptop', en: 'Laptop' },
  { slug: 'dien-thoai', vi: 'Điện thoại', en: 'Phone' },
  { slug: 'may-tinh-bang', vi: 'Máy tính bảng', en: 'Tablet' },
  { slug: 'phu-kien', vi: 'Phụ kiện', en: 'Accessory' },
];

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, getQuantity } = useCart();
  const { lang, tx } = useI18n();

  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';
  const grade = searchParams.get('grade') ?? '';
  const sort = searchParams.get('sort') ?? '';
  const onlyInStock = searchParams.get('in_stock') === '1';
  const onlyGoodBattery = searchParams.get('min_battery') === '85';

  const [allCatalog, setAllCatalog] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [toastName, setToastName] = useState<string | null>(null);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const draggedEnough = useRef(false);
  const wheelLock = useRef(0);

  const updateParam = (key: string, value: string | null) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value && value.trim()) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
        return next;
      },
      { replace: true }
    );
  };

  useEffect(() => {
    let cancelled = false;
    api
      .listProducts()
      .then((list) => {
        if (!cancelled) setAllCatalog(list);
      })
      .catch(() => {
        // Handled by primary list query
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
        search,
        category,
        grade,
        sort,
        in_stock: onlyInStock,
        min_battery: onlyGoodBattery ? 85 : undefined,
      })
      .then((data) => {
        if (!cancelled) {
          setProducts(data);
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
  }, [search, category, grade, sort, onlyInStock, onlyGoodBattery, reloadTick]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { '': allCatalog.length };
    for (const p of allCatalog) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [allCatalog]);

  const spotlightList = useMemo(() => {
    const gradeA = allCatalog.filter((p) => p.grade === 'A' && p.stock > 0 && p.battery !== null);
    if (gradeA.length > 0) return gradeA;
    const inStock = allCatalog.filter((p) => p.stock > 0);
    return inStock.length > 0 ? inStock.slice(0, 3) : allCatalog.slice(0, 1);
  }, [allCatalog]);

  const safeSpotlightIdx =
    spotlightList.length > 0 ? spotlightIdx % spotlightList.length : 0;
  const spotlight = spotlightList[safeSpotlightIdx] ?? null;
  const spotlightImg = spotlight ? resolveImageUrl(spotlight.image) : null;

  const stepSpotlight = (delta: number) => {
    if (spotlightList.length <= 1) return;
    setSpotlightIdx((prev) => (prev + delta + spotlightList.length) % spotlightList.length);
  };

  const handleSpotlightPointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (spotlightList.length <= 1 || e.button !== 0) return;
    dragStartX.current = e.clientX;
    draggedEnough.current = false;
  };

  const handleSpotlightPointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    if (Math.abs(dx) > 6) {
      draggedEnough.current = true;
    }
    setDragOffset(Math.max(-72, Math.min(72, dx * 0.45)));
  };

  const finishSpotlightDrag = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    setDragOffset(0);
    if (dx <= -36) {
      stepSpotlight(1);
    } else if (dx >= 36) {
      stepSpotlight(-1);
    }
  };

  const handleSpotlightWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (spotlightList.length <= 1) return;
    if (Math.abs(e.deltaX) < 18 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const now = Date.now();
    if (now - wheelLock.current < 320) return;
    wheelLock.current = now;
    stepSpotlight(e.deltaX > 0 ? 1 : -1);
  };

  const hasFilters = Boolean(
    search.trim() || category || grade || sort || onlyInStock || onlyGoodBattery
  );

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    const inCart = getQuantity(product.id);
    if (product.stock <= inCart) return;
    addToCart(product, 1);
    setRecentlyAddedId(product.id);
    setToastName(product.name);
    window.setTimeout(() => {
      setRecentlyAddedId((cur) => (cur === product.id ? null : cur));
    }, 1200);
    window.setTimeout(() => {
      setToastName((cur) => (cur === product.name ? null : cur));
    }, 2600);
  };

  const handleCardMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = x / rect.width - 0.5;
    const py = y / rect.height - 0.5;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.setProperty('--rx', `${(-py * 4).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(px * 4).toFixed(2)}deg`);
  };

  const handleCardLeave = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div className="container">
      <section className="hero-editorial" aria-label={tx('Giới thiệu Take Ownership', 'About Take Ownership')}>
        <div className="hero-orb-green" aria-hidden="true" />
        <div className="hero-orb-cerulean" aria-hidden="true" />

        <div className="hero-content">
          <p className="hero-serif-quote">Checked grade. Real battery.</p>
          <h1 className="hero-title">
            {tx(
              'Thiết bị tân trang kiểm định rõ ngoại hình và pin.',
              'Refurbished devices with verified condition and battery.'
            )}
          </h1>
          <p className="hero-subtitle">
            {tx(
              'Mỗi laptop, điện thoại và máy tính bảng đều công khai phân loại ngoại hình, dung lượng pin thực tế và tồn kho tại cửa hàng.',
              'Every laptop, phone, and tablet lists its exact cosmetic grade, tested battery percentage, and live stock before you buy.'
            )}
          </p>
          <div className="hero-shipping-strip">
            <div className="hero-info-chip">
              <span>{tx('Miễn phí giao hàng từ', 'Free shipping from')}</span>
              <strong className="mono">500.000 ₫</strong>
            </div>
            <div className="hero-info-chip">
              <span>{tx('Đơn dưới ngưỡng', 'Below threshold')}</span>
              <strong className="mono light">30.000 ₫</strong>
            </div>
          </div>
        </div>

        {spotlight && (
          <div
            className="hero-spotlight-col"
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            onWheel={handleSpotlightWheel}
          >
            <Link
              to={`/products/${spotlight.id}`}
              className="spotlight-card"
              draggable={false}
              style={
                dragOffset !== 0
                  ? { transform: `translateX(${dragOffset}px)`, transition: 'none' }
                  : undefined
              }
              onPointerDown={handleSpotlightPointerDown}
              onPointerMove={handleSpotlightPointerMove}
              onPointerUp={finishSpotlightDrag}
              onPointerCancel={finishSpotlightDrag}
              onPointerLeave={(e) => {
                if (dragStartX.current !== null) finishSpotlightDrag(e);
              }}
              onClick={(e) => {
                if (draggedEnough.current) {
                  e.preventDefault();
                  draggedEnough.current = false;
                }
              }}
              data-testid="hero-spotlight-card"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <GradeBadge grade={spotlight.grade} showMeaning />
                {spotlight.battery !== null && (
                  <BatteryRing battery={spotlight.battery} size={48} strokeWidth={5} darkSurface />
                )}
              </div>

              <div className="spotlight-media">
                <div className="spotlight-thumb">
                  {spotlightImg ? (
                    <img
                      src={spotlightImg}
                      alt={spotlight.name}
                      width={104}
                      height={84}
                      draggable={false}
                      fetchPriority="high"
                    />
                  ) : (
                    <ImageOff size={20} color="var(--ink-muted)" aria-hidden="true" />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '1.14rem', lineHeight: 1.25, color: '#FFFFFF' }}>
                    {spotlight.name}
                  </div>
                  <p
                    className="product-card-desc"
                    style={{ marginTop: 4, color: 'var(--ink-sea-mist)' }}
                  >
                    {spotlight.description}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                <span className="mono" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#FFFFFF' }}>
                  <Money amount={spotlight.price} />
                </span>
                <span className="btn btn-primary btn-sm">{tx('Xem máy', 'Inspect')}</span>
              </div>
            </Link>

            {spotlightList.length > 1 && (
              <div
                style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', padding: '0 4px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="spotlight-dots" role="group" aria-label={tx('Chuyển thiết bị tiêu biểu', 'Featured devices')}>
                    {spotlightList.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={idx === safeSpotlightIdx}
                        aria-label={tx(`Xem ${item.name}`, `View ${item.name}`)}
                        className={`spotlight-dot${idx === safeSpotlightIdx ? ' active' : ''}`}
                        onClick={() => setSpotlightIdx(idx)}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      className="spotlight-nav-btn"
                      aria-label={tx('Thiết bị trước', 'Previous device')}
                      onClick={() => stepSpotlight(-1)}
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="spotlight-nav-btn"
                      aria-label={tx('Thiết bị tiếp theo', 'Next device')}
                      onClick={() => stepSpotlight(1)}
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="trust-strip" aria-label={tx('Cam kết kiểm định', 'Inspection highlights')}>
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--sea-green)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>{tx('Đo pin từng máy', 'Tested battery health')}</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              {tx('Hiển thị phần trăm thực tế từ 0 đến 100%', 'Exact percentage shown from 0 to 100%')}
            </div>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--marigold)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>{tx('Phân loại A / B / C / Parts', 'Clear A / B / C / Parts grades')}</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              {tx('Biết rõ ngoại hình trước khi đặt mua', 'Know cosmetic wear before ordering')}
            </div>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--coral)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>{tx('Thanh toán khi nhận hàng', 'Pay upon delivery')}</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              {tx('Kiểm tra trực tiếp, miễn phí ship từ 500.000 ₫', 'Inspect on arrival, free shipping from 500.000 ₫')}
            </div>
          </div>
        </div>
      </section>

      <section className="filter-panel" aria-label={tx('Bộ lọc sản phẩm', 'Filter products')}>
        <div className="category-pills-row">
          <div className="pill-group" role="group" aria-label={tx('Chọn nhanh danh mục', 'Category filter')}>
            {CATEGORY_PILLS.map((pill) => {
              const count = categoryCounts[pill.slug];
              return (
                <button
                  key={pill.slug || 'all'}
                  type="button"
                  className={`filter-pill${category === pill.slug ? ' active' : ''}`}
                  aria-pressed={category === pill.slug}
                  onClick={() => updateParam('category', pill.slug || null)}
                  data-testid={`category-pill-${pill.slug || 'all'}`}
                >
                  <span>{lang === 'en' ? pill.en : pill.vi}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="pill-count">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pill-group" role="group" aria-label={tx('Lọc nhanh chất lượng', 'Quick filters')}>
            <button
              type="button"
              className={`filter-pill${onlyInStock ? ' accent-active' : ''}`}
              aria-pressed={onlyInStock}
              onClick={() => updateParam('in_stock', onlyInStock ? null : '1')}
              data-testid="quick-filter-in-stock"
            >
              {tx('Chỉ hiện còn hàng', 'In stock only')}
            </button>
            <button
              type="button"
              className={`filter-pill${onlyGoodBattery ? ' accent-active' : ''}`}
              aria-pressed={onlyGoodBattery}
              onClick={() => updateParam('min_battery', onlyGoodBattery ? null : '85')}
              data-testid="quick-filter-good-battery"
            >
              {tx('Pin tốt ≥ 85%', 'Battery ≥ 85%')}
            </button>
          </div>
        </div>

        <div className="filter-bar">
          <div className="field-group">
            <label className="field-label" htmlFor="search-input">
              {tx('Tìm theo tên thiết bị', 'Search by device name')}
            </label>
            <input
              id="search-input"
              name="search"
              type="search"
              autoComplete="off"
              className="input-control"
              placeholder="MacBook, iPhone, ThinkPad, iPad…"
              value={search}
              onChange={(e) => updateParam('search', e.target.value)}
              data-testid="product-search-input"
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="grade-filter">
              {tx('Phân loại ngoại hình', 'Condition grade')}
            </label>
            <select
              id="grade-filter"
              name="grade"
              className="select-control"
              value={grade}
              onChange={(e) => updateParam('grade', e.target.value)}
              data-testid="grade-filter-select"
            >
              <option value="">{tx('Tất cả phân loại', 'All grades')}</option>
              <option value="A">{tx('Loại A (Như mới)', 'Grade A (Like new)')}</option>
              <option value="B">{tx('Loại B (Trầy nhẹ)', 'Grade B (Light wear)')}</option>
              <option value="C">{tx('Loại C (Trầy rõ)', 'Grade C (Visible wear)')}</option>
              <option value="Parts">{tx('Linh kiện (Parts)', 'Parts (For parts)')}</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sort-select">
              {tx('Sắp xếp', 'Sort by')}
            </label>
            <select
              id="sort-select"
              name="sort"
              className="select-control"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              data-testid="product-sort-select"
            >
              <option value="">{tx('Mặc định', 'Default')}</option>
              <option value="price_asc">{tx('Giá: Thấp đến cao', 'Price: Low to High')}</option>
              <option value="price_desc">{tx('Giá: Cao đến thấp', 'Price: High to Low')}</option>
              <option value="battery_desc">{tx('Pin: Cao đến thấp', 'Battery: High to Low')}</option>
              <option value="battery_asc">{tx('Pin: Thấp đến cao', 'Battery: Low to High')}</option>
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div
          className="alert-error"
          role="alert"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
        >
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
        <div className="product-grid" aria-busy="true" aria-label={tx('Đang tải danh sách thiết bị', 'Loading devices')}>
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="skeleton-card">
              <div className="skeleton-block" style={{ height: 170 }} />
              <div className="skeleton-block" style={{ height: 14, width: '38%' }} />
              <div className="skeleton-block" style={{ height: 20, width: '78%' }} />
              <div className="skeleton-block" style={{ height: 32, width: '100%' }} />
            </div>
          ))}
        </div>
      ) : error && products.length === 0 ? null : products.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center' }} data-testid="empty-product-state">
          <p style={{ margin: '0 0 12px', color: 'var(--ink-muted)' }}>
            {tx(
              'Không có thiết bị nào khớp với bộ lọc hiện tại.',
              'No devices match the current filters.'
            )}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSearchParams({}, { replace: true })}
              data-testid="reset-filters-button"
            >
              {tx('Xoá bộ lọc', 'Clear filters')}
            </button>
          )}
        </div>
      ) : (
        <div className="product-grid" data-testid="product-grid">
          {products.map((product) => {
            const imgUrl = resolveImageUrl(product.image);
            const soldOut = product.stock <= 0;
            const inCart = getQuantity(product.id);
            const reachedCap = !soldOut && inCart >= product.stock;
            const isJustAdded = recentlyAddedId === product.id;

            return (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                className="product-card"
                onMouseMove={handleCardMove}
                onMouseLeave={handleCardLeave}
                data-testid={`product-card-${product.id}`}
              >
                <div className="product-image-box">
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={product.name}
                      width={320}
                      height={240}
                      loading="lazy"
                    />
                  ) : (
                    <div className="no-photo-placeholder">
                      <ImageOff size={24} aria-hidden="true" />
                      <span>{tx('Chưa có ảnh', 'No photo')}</span>
                    </div>
                  )}

                  {product.battery !== null && (
                    <span className="glass-battery-chip" aria-hidden="true">
                      <BatteryCharging size={13} />
                      <span>{product.battery}%</span>
                    </span>
                  )}

                  {soldOut && (
                    <span className="sold-out-pill" data-testid={`sold-out-badge-${product.id}`}>
                      {tx('Hết hàng', 'Sold out')}
                    </span>
                  )}
                </div>

                <div className="product-card-body">
                  <div className="product-category-tag">
                    {getCategoryLabel(product.category, lang)}
                  </div>
                  <h2 className="product-card-title">{product.name}</h2>
                  {product.description && (
                    <p className="product-card-desc">{product.description}</p>
                  )}

                  <div className="product-meta-row">
                    <GradeBadge grade={product.grade} />
                    <BatteryBar battery={product.battery} compact />
                  </div>

                  <div className="product-footer-row">
                    <div>
                      <Money amount={product.price} className="product-price" />
                      <div
                        className="mono"
                        style={{
                          fontSize: '0.76rem',
                          color: soldOut ? 'var(--raspberry)' : 'var(--ink-muted)',
                          fontWeight: soldOut ? 700 : 500,
                          marginTop: 2,
                        }}
                      >
                        {soldOut
                          ? tx('Hết hàng', 'Sold out')
                          : tx(`Còn ${product.stock} máy`, `${product.stock} in stock`)}
                      </div>
                    </div>

                    {!soldOut && (
                      <button
                        type="button"
                        className={`quick-add-btn${isJustAdded ? ' added' : ''}`}
                        disabled={reachedCap}
                        onClick={(e) => handleQuickAdd(e, product)}
                        aria-label={tx(
                          `Thêm nhanh ${product.name} vào giỏ`,
                          `Quick add ${product.name} to cart`
                        )}
                        data-testid={`quick-add-${product.id}`}
                      >
                        {isJustAdded ? (
                          <>
                            <Check size={14} aria-hidden="true" />
                            <span>{tx('Đã thêm', 'Added')}</span>
                          </>
                        ) : (
                          <>
                            <Plus size={14} aria-hidden="true" />
                            <span>
                              {reachedCap
                                ? tx('Đủ kho', 'Maxed')
                                : tx('Thêm', 'Add')}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {toastName && (
        <div className="glass-toast" role="status" aria-live="polite" data-testid="quick-add-toast">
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
