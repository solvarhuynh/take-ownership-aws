import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BatteryCharging, Check, ImageOff, Plus } from 'lucide-react';
import { api } from '../api';
import { BatteryBar } from '../components/BatteryBar';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import { CATEGORY_LABELS, resolveImageUrl } from '../format';
import type { Product } from '../types';

const CATEGORY_PILLS: { slug: string; label: string }[] = [
  { slug: '', label: 'Tất cả' },
  { slug: 'laptop', label: 'Laptop' },
  { slug: 'dien-thoai', label: 'Điện thoại' },
  { slug: 'may-tinh-bang', label: 'Máy tính bảng' },
  { slug: 'phu-kien', label: 'Phụ kiện' },
];

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, getQuantity } = useCart();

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
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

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
  }, []);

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
  }, [search, category, grade, sort, onlyInStock, onlyGoodBattery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { '': allCatalog.length };
    for (const p of allCatalog) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [allCatalog]);

  const spotlight = useMemo(() => {
    if (allCatalog.length === 0) return null;
    return (
      allCatalog.find((p) => p.grade === 'A' && p.stock > 0 && p.battery !== null) ??
      allCatalog.find((p) => p.stock > 0) ??
      allCatalog[0]
    );
  }, [allCatalog]);

  const hasFilters = Boolean(
    search.trim() || category || grade || sort || onlyInStock || onlyGoodBattery
  );

  const spotlightImg = spotlight ? resolveImageUrl(spotlight.image) : null;

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    const inCart = getQuantity(product.id);
    if (product.stock <= inCart) return;
    addToCart(product, 1);
    setRecentlyAddedId(product.id);
    window.setTimeout(() => {
      setRecentlyAddedId((cur) => (cur === product.id ? null : cur));
    }, 1200);
  };

  return (
    <div className="container">
      <section className="hero-editorial" aria-label="Giới thiệu Take Ownership">
        <div className="hero-orb-green" aria-hidden="true" />
        <div className="hero-orb-cerulean" aria-hidden="true" />

        <div>
          <h1 className="hero-title">
            Thiết bị tân trang kiểm định rõ ngoại hình và pin.
          </h1>
          <p className="hero-serif-quote">
            Minh bạch từng vết xước, rõ ràng từng phần trăm pin.
          </p>
          <p className="hero-subtitle">
            Mỗi chiếc laptop, điện thoại và máy tính bảng đều công khai phân loại ngoại hình, dung
            lượng pin thực tế và tồn kho ngay tại cửa hàng.
          </p>
          <div className="hero-shipping-strip">
            <div className="hero-info-chip">
              <span>Miễn phí giao hàng từ</span>
              <strong className="mono">500.000 ₫</strong>
            </div>
            <div className="hero-info-chip">
              <span>Đơn dưới ngưỡng</span>
              <strong className="mono light">30.000 ₫</strong>
            </div>
          </div>
        </div>

        {spotlight && (
          <Link
            to={`/products/${spotlight.id}`}
            className="spotlight-card"
            data-testid="hero-spotlight-card"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <GradeBadge grade={spotlight.grade} showMeaning />
              {spotlight.battery !== null && (
                <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700, color: '#FFFFFF' }}>
                  Pin {spotlight.battery}%
                </span>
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
              <span className="btn btn-primary btn-sm">Xem máy</span>
            </div>
          </Link>
        )}
      </section>

      <section className="trust-strip" aria-label="Cam kết kiểm định">
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--sea-green)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>Đo pin từng máy</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              Hiển thị phần trăm thực tế từ 0 đến 100%
            </div>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--marigold)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>Phân loại A / B / C / Parts</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              Biết rõ ngoại hình trước khi đặt mua
            </div>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-dot" style={{ background: 'var(--coral)' }} aria-hidden="true" />
          <div style={{ fontSize: '0.88rem' }}>
            <strong>Thanh toán khi nhận hàng</strong>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
              Kiểm tra trực tiếp, miễn phí ship từ 500.000 ₫
            </div>
          </div>
        </div>
      </section>

      <section className="filter-panel" aria-label="Bộ lọc sản phẩm">
        <div className="category-pills-row">
          <div className="pill-group" role="group" aria-label="Chọn nhanh danh mục">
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
                  <span>{pill.label}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="pill-count">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pill-group" role="group" aria-label="Lọc nhanh chất lượng">
            <button
              type="button"
              className={`filter-pill${onlyInStock ? ' accent-active' : ''}`}
              aria-pressed={onlyInStock}
              onClick={() => updateParam('in_stock', onlyInStock ? null : '1')}
              data-testid="quick-filter-in-stock"
            >
              Chỉ hiện còn hàng
            </button>
            <button
              type="button"
              className={`filter-pill${onlyGoodBattery ? ' accent-active' : ''}`}
              aria-pressed={onlyGoodBattery}
              onClick={() => updateParam('min_battery', onlyGoodBattery ? null : '85')}
              data-testid="quick-filter-good-battery"
            >
              Pin tốt ≥ 85%
            </button>
          </div>
        </div>

        <div className="filter-bar">
          <div className="field-group">
            <label className="field-label" htmlFor="search-input">
              Tìm theo tên thiết bị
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
              Phân loại ngoại hình
            </label>
            <select
              id="grade-filter"
              name="grade"
              className="select-control"
              value={grade}
              onChange={(e) => updateParam('grade', e.target.value)}
              data-testid="grade-filter-select"
            >
              <option value="">Tất cả phân loại</option>
              <option value="A">Loại A (Như mới)</option>
              <option value="B">Loại B (Trầy nhẹ)</option>
              <option value="C">Loại C (Trầy rõ)</option>
              <option value="Parts">Linh kiện (Parts)</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sort-select">
              Sắp xếp
            </label>
            <select
              id="sort-select"
              name="sort"
              className="select-control"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              data-testid="product-sort-select"
            >
              <option value="">Mặc định</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
              <option value="battery_desc">Pin: Cao đến thấp</option>
              <option value="battery_asc">Pin: Thấp đến cao</option>
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          Đang tải danh sách thiết bị…
        </div>
      ) : products.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center' }} data-testid="empty-product-state">
          <p style={{ margin: '0 0 12px', color: 'var(--ink-muted)' }}>
            Không có thiết bị nào khớp với bộ lọc hiện tại.
          </p>
          {hasFilters && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSearchParams({}, { replace: true })}
              data-testid="reset-filters-button"
            >
              Xoá bộ lọc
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
                      <span>Chưa có ảnh</span>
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
                      Hết hàng
                    </span>
                  )}
                </div>

                <div className="product-card-body">
                  <div className="product-category-tag">
                    {CATEGORY_LABELS[product.category] ?? product.category}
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
                        {soldOut ? 'Hết hàng' : `Còn ${product.stock} máy`}
                      </div>
                    </div>

                    {!soldOut && (
                      <button
                        type="button"
                        className={`quick-add-btn${isJustAdded ? ' added' : ''}`}
                        disabled={reachedCap}
                        onClick={(e) => handleQuickAdd(e, product)}
                        aria-label={`Thêm nhanh ${product.name} vào giỏ`}
                        data-testid={`quick-add-${product.id}`}
                      >
                        {isJustAdded ? (
                          <>
                            <Check size={14} aria-hidden="true" />
                            <span>Đã thêm</span>
                          </>
                        ) : (
                          <>
                            <Plus size={14} aria-hidden="true" />
                            <span>{reachedCap ? 'Đủ kho' : 'Thêm'}</span>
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
    </div>
  );
}
