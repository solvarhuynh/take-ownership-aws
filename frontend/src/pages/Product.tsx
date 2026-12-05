import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, ImageOff, Maximize2, Truck, X } from 'lucide-react';
import { api } from '../api';
import { BatteryBar } from '../components/BatteryBar';
import { GradeBadge } from '../components/GradeBadge';
import { Modal } from '../components/Modal';
import { Money } from '../components/Money';
import { ProductInformation } from '../components/ProductInformation';
import { StoreFooter } from '../components/StoreFooter';
import { StoreProductCard } from '../components/StoreProductCard';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import {
  getCategoryLabel,
  getGradeMeaning,
  hasNaturalBackdrop,
  localizeApiError,
  resolveImageUrl,
} from '../format';
import type { GradeCode, Product } from '../types';

const GRADE_ORDER: GradeCode[] = ['A', 'B', 'C', 'Parts'];

const GRADE_SHORT_VI: Record<GradeCode, string> = {
  A: 'Gần như không có vết xước.',
  B: 'Vài vết xước nhỏ, nhìn gần mới thấy.',
  C: 'Có vết trầy hoặc cấn rõ trên vỏ.',
  Parts: 'Có bộ phận hỏng, bán phục vụ sửa chữa hoặc lấy linh kiện.',
};

const GRADE_SHORT_EN: Record<GradeCode, string> = {
  A: 'Almost zero visible signs of wear.',
  B: 'Minor light marks, only noticeable up close.',
  C: 'Visible scratches or dents on the casing.',
  Parts: 'Has a faulty component, sold for repair or spare parts.',
};

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getQuantity, addToCart } = useCart();
  const { lang, tx } = useI18n();

  const [product, setProduct] = useState<Product | null>(null);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [qtyAnimKey, setQtyAnimKey] = useState(0);
  const [addedNotice, setAddedNotice] = useState<number | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const [gradeExpanded, setGradeExpanded] = useState(false);
  const [inspectedGrade, setInspectedGrade] = useState<GradeCode | null>(null);
  const [relatedAddedId, setRelatedAddedId] = useState<string | null>(null);
  const [toastName, setToastName] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAddedNotice(null);
    setQuantity(1);
    setGradeExpanded(false);
    setInspectedGrade(null);
    window.scrollTo({ top: 0, behavior: 'auto' });

    api
      .getProduct(id)
      .then((data) => {
        if (!cancelled) {
          setProduct(data);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });

    api
      .listProducts()
      .then((list) => {
        if (!cancelled) setCatalog(list);
      })
      .catch(() => {
        // Optional related items
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const inCartQty = product ? getQuantity(product.id) : 0;
  const remainingStock = product ? Math.max(0, product.stock - inCartQty) : 0;

  useEffect(() => {
    if (remainingStock > 0 && quantity > remainingStock) {
      setQuantity(remainingStock);
    } else if (remainingStock > 0 && quantity < 1) {
      setQuantity(1);
    }
  }, [remainingStock, quantity]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const others = catalog.filter((item) => item.id !== product.id);
    const sameCategory = others.filter(
      (item) => item.category === product.category && item.stock > 0
    );
    const otherInStock = others.filter(
      (item) => item.category !== product.category && item.stock > 0
    );
    const soldOutRest = others.filter((item) => item.stock <= 0);
    return [...sameCategory, ...otherInStock, ...soldOutRest].slice(0, 4);
  }, [catalog, product]);

  if (loading) {
    return (
      <div className="container">
        <div className="ref-detail-grid" aria-busy="true">
          <div className="skeleton-card" style={{ height: 420 }}>
            <div className="skeleton-block" style={{ height: '100%', borderRadius: 20 }} />
          </div>
          <div className="skeleton-card" style={{ height: 420 }}>
            <div className="skeleton-block" style={{ height: 18, width: '30%' }} />
            <div className="skeleton-block" style={{ height: 36, width: '72%' }} />
            <div className="skeleton-block" style={{ height: 160, width: '100%' }} />
            <div className="skeleton-block" style={{ height: 48, width: '100%' }} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container">
        <div className="alert-error" role="alert">
          {localizeApiError(error ?? 'Product not found.', lang)}
        </div>
        <Link to="/" className="btn btn-secondary">
          <ArrowLeft size={16} aria-hidden="true" /> {tx('Quay lại cửa hàng', 'Back to store')}
        </Link>
      </div>
    );
  }

  const imgUrl = resolveImageUrl(product.image);
  const soldOut = product.stock <= 0;
  const activeGradeInfo = inspectedGrade ?? product.grade;
  const gradeMeaningText = getGradeMeaning(product.grade, lang);
  const gradeShortNote =
    lang === 'en' ? GRADE_SHORT_EN[product.grade] : GRADE_SHORT_VI[product.grade];

  const updateQty = (next: number) => {
    setQuantity(next);
    setQtyAnimKey((k) => k + 1);
  };

  const handlePhotoMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const ox = ((e.clientX - rect.left) / rect.width) * 100;
    const oy = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--ox', `${ox.toFixed(1)}%`);
    el.style.setProperty('--oy', `${oy.toFixed(1)}%`);
  };

  const handleAdd = () => {
    if (soldOut || remainingStock <= 0) return;
    const toAdd = Math.min(Math.max(1, quantity), remainingStock);
    addToCart(product, toAdd);
    setAddedNotice(toAdd);
    setJustAdded(true);
    setQuantity(1);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  const handleBuyNow = () => {
    if (soldOut) return;
    if (remainingStock > 0) {
      const toAdd = Math.min(Math.max(1, quantity), remainingStock);
      addToCart(product, toAdd);
    }
    navigate('/checkout');
  };

  const handleRelatedQuickAdd = (e: React.MouseEvent, item: Product) => {
    e.preventDefault();
    e.stopPropagation();
    const inCart = getQuantity(item.id);
    if (item.stock <= inCart) return;
    addToCart(item, 1);
    setRelatedAddedId(item.id);
    setToastName(item.name);
    window.setTimeout(() => {
      setRelatedAddedId((cur) => (cur === item.id ? null : cur));
    }, 1200);
    window.setTimeout(() => {
      setToastName((cur) => (cur === item.name ? null : cur));
    }, 2600);
  };

  return (
    <div className="ref-detail-page">
      <div className="container detail-page-enter">
        <nav className="breadcrumb" aria-label={tx('Đường dẫn', 'Breadcrumb')}>
          <Link to="/" data-testid="back-to-store-link">
            {tx('Cửa hàng', 'Store')}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to={`/?category=${encodeURIComponent(product.category)}`}>
            {getCategoryLabel(product.category, lang)}
          </Link>
          <span aria-hidden="true">/</span>
          <span style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>{product.name}</span>
        </nav>

        <div className="ref-detail-grid">
          <button
            type="button"
            className={`detail-photo-panel ref-detail-photo-stage liquid-glass-surface${imgUrl ? ' zoomable' : ''}`}
            onMouseMove={imgUrl ? handlePhotoMove : undefined}
            onClick={() => {
              if (imgUrl) setLightboxOpen(true);
            }}
            disabled={!imgUrl}
            aria-label={
              imgUrl ? tx(`Phóng to ảnh ${product.name}`, `Zoom ${product.name} photo`) : undefined
            }
          >
            <div
              className={`ref-detail-photo-inner${imgUrl && hasNaturalBackdrop(product.image) ? ' has-ambient-photo' : ' is-cutout-photo'}`}
              style={
                imgUrl && hasNaturalBackdrop(product.image)
                  ? ({ '--photo-url': `url("${imgUrl}")` } as React.CSSProperties)
                  : undefined
              }
            >
              {imgUrl ? (
                <>
                  <img
                    src={imgUrl}
                    alt={product.name}
                    width={540}
                    height={400}
                    fetchPriority="high"
                  />
                  <span className="photo-zoom-hint" aria-hidden="true">
                    <Maximize2 size={13} />
                    <span>{tx('Nhấn để phóng to', 'Click to zoom')}</span>
                  </span>
                </>
              ) : (
                <div className="no-photo-placeholder">
                  <ImageOff size={32} aria-hidden="true" />
                  <span>{tx('Chưa có ảnh', 'No photo')}</span>
                </div>
              )}
            </div>
            {soldOut && <span className="sold-out-pill">{tx('Hết hàng', 'Sold out')}</span>}
          </button>

          <div className="ref-detail-buy-col">
            <div className="detail-stagger-1">
              <div className="ref-detail-cat-label">{getCategoryLabel(product.category, lang)}</div>
              <h1 className="ref-detail-title" data-testid="product-detail-name">
                {product.name}
              </h1>
              <Money
                amount={product.price}
                className="ref-detail-price"
                testId="product-detail-price"
              />
            </div>

            <div className="ref-buy-spec-list detail-stagger-2">
              <div className="ref-buy-spec-row">
                <div className="ref-buy-spec-top">
                  <span className="ref-buy-spec-label">{tx('Tình trạng', 'Condition')}</span>
                  <button
                    type="button"
                    className={`ref-grade-toggle-btn ref-dot-tone-${product.grade}`}
                    aria-expanded={gradeExpanded}
                    aria-controls="grade-inspection-details"
                    onClick={() => {
                      setGradeExpanded((prev) => {
                        if (prev) setInspectedGrade(null);
                        return !prev;
                      });
                    }}
                    data-testid="grade-disclosure-toggle"
                  >
                    <span className="ref-grade-dot" aria-hidden="true" />
                    <span data-testid={`grade-badge-${product.grade}`}>
                      {product.grade === 'Parts'
                        ? gradeMeaningText
                        : `${product.grade} · ${gradeMeaningText}`}
                    </span>
                    <ChevronDown
                      size={14}
                      className={`ref-chevron-icon${gradeExpanded ? ' is-open' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <p className="ref-buy-spec-sub">{gradeShortNote}</p>

                {gradeExpanded && (
                  <div
                    id="grade-inspection-details"
                    className="grade-disclosure-panel"
                    style={{ marginTop: 12 }}
                    data-testid="grade-disclosure-panel"
                  >
                    <div
                      className="grade-scale"
                      role="group"
                      aria-label={tx('Thang phân loại ngoại hình', 'Condition grade scale')}
                    >
                      {GRADE_ORDER.map((g) => (
                        <button
                          key={g}
                          type="button"
                          className={`grade-scale-item${product.grade === g ? ' active' : ''}${inspectedGrade === g ? ' inspected' : ''}`}
                          onClick={() => setInspectedGrade(g === product.grade ? null : g)}
                        >
                          <div className="mono">
                            {g === 'Parts' ? 'Parts' : lang === 'en' ? `Grade ${g}` : `Loại ${g}`}
                          </div>
                          <div style={{ fontSize: '0.73rem', marginTop: 2 }}>
                            {getGradeMeaning(g, lang)}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="grade-explain-note">
                      <strong>{getGradeMeaning(activeGradeInfo, lang)}:</strong>{' '}
                      {lang === 'en'
                        ? GRADE_SHORT_EN[activeGradeInfo]
                        : GRADE_SHORT_VI[activeGradeInfo]}
                    </div>
                  </div>
                )}
              </div>

              {product.battery !== null && (
                <div className="ref-buy-spec-row">
                  <BatteryBar battery={product.battery} />
                </div>
              )}

              <div className="ref-buy-spec-row ref-buy-spec-inline">
                <span className="ref-buy-spec-label">{tx('Tồn kho', 'Availability')}</span>
                {soldOut ? (
                  <span className="ref-soldout-inline" data-testid="product-detail-sold-out">
                    {tx('Hết hàng', 'Sold out')}
                  </span>
                ) : (
                  <span className="ref-buy-spec-val mono" data-testid="product-detail-stock">
                    {tx(`Còn ${product.stock} máy`, `${product.stock} in stock`)}
                    {inCartQty > 0
                      ? tx(` (trong giỏ: ${inCartQty})`, ` (${inCartQty} in cart)`)
                      : ''}
                  </span>
                )}
              </div>

              {!soldOut && (
                <div className="ref-buy-spec-row ref-buy-spec-inline">
                  <span className="ref-buy-spec-label">{tx('Số lượng', 'Quantity')}</span>
                  <div className="ref-minimal-stepper" aria-label={tx('Chọn số lượng', 'Quantity')}>
                    <button
                      type="button"
                      className="ref-step-btn"
                      aria-label={tx('Giảm số lượng', 'Decrease quantity')}
                      disabled={quantity <= 1 || remainingStock <= 0}
                      onClick={() => updateQty(Math.max(1, quantity - 1))}
                      data-testid="product-qty-decrease"
                    >
                      −
                    </button>
                    <span
                      key={qtyAnimKey}
                      className="ref-step-val mono qty-pop"
                      data-testid="product-qty-value"
                    >
                      {remainingStock > 0 ? quantity : 0}
                    </span>
                    <button
                      type="button"
                      className="ref-step-btn"
                      aria-label={tx('Tăng số lượng', 'Increase quantity')}
                      disabled={quantity >= remainingStock}
                      onClick={() => updateQty(Math.min(remainingStock, quantity + 1))}
                      data-testid="product-qty-increase"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!soldOut ? (
              <div className="ref-detail-cta-row detail-stagger-3">
                <button
                  type="button"
                  className={`ref-btn-outline-pill${justAdded ? ' is-added' : ''}`}
                  disabled={remainingStock <= 0}
                  onClick={handleAdd}
                  data-testid="product-add-to-cart-button"
                >
                  {justAdded ? (
                    <>
                      <Check size={16} aria-hidden="true" />
                      <span>{tx('Đã thêm vào giỏ', 'Added to cart')}</span>
                    </>
                  ) : (
                    <span>
                      {remainingStock <= 0
                        ? tx('Đã chọn tối đa kho', 'Max stock in cart')
                        : tx('Thêm vào giỏ', 'Add to cart')}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className="ref-btn-midnight ref-btn-buy-fill"
                  disabled={remainingStock <= 0 && inCartQty <= 0}
                  onClick={handleBuyNow}
                  data-testid="product-buy-now-button"
                >
                  {tx('Mua ngay', 'Buy now')}
                </button>
              </div>
            ) : (
              <div className="ref-detail-cta-row detail-stagger-3">
                <button
                  type="button"
                  className="ref-btn-outline-pill"
                  disabled
                  style={{ width: '100%' }}
                >
                  {tx('Thiết bị tạm hết hàng', 'Currently out of stock')}
                </button>
              </div>
            )}

            <div className="ref-detail-ship-note detail-stagger-4">
              <Truck size={15} aria-hidden="true" />
              <span>
                {tx('Miễn phí giao từ ', 'Free shipping from ')}
                <strong className="mono">500.000 ₫</strong>
                {tx(', dưới mức này ', ', otherwise ')}
                <strong className="mono">30.000 ₫</strong>
              </span>
            </div>

            {addedNotice && (
              <div
                className="alert-info notice-slide-in"
                role="status"
                aria-live="polite"
                style={{
                  marginTop: 14,
                  marginBottom: 0,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
                data-testid="added-to-cart-notice"
              >
                <span>
                  {tx(
                    `Đã thêm ${addedNotice} sản phẩm vào giỏ hàng.`,
                    `Added ${addedNotice} item(s) to cart.`
                  )}
                </span>
                <Link
                  to="/cart"
                  style={{ fontWeight: 700, textDecoration: 'underline' }}
                  data-testid="go-to-cart-link"
                >
                  {tx('Xem giỏ hàng', 'View cart')}
                </Link>
              </div>
            )}
          </div>

          <section
            className="panel ref-detail-desc-card liquid-glass-surface"
            aria-label={tx('Mô tả thiết bị', 'Device description')}
          >
            <h2 className="ref-desc-card-title">{tx('Mô tả', 'Description')}</h2>
            <p className="ref-desc-card-copy" data-testid="product-detail-description">
              {product.description ||
                tx('Thông tin mô tả đang được cập nhật.', 'The description is being updated.')}
            </p>

            <div className="ref-desc-summary-grid">
              <div>
                <span className="ref-desc-meta-label">{tx('Danh mục', 'Category')}</span>
                <strong className="ref-desc-meta-val">
                  {getCategoryLabel(product.category, lang)}
                </strong>
              </div>
              <div>
                <span className="ref-desc-meta-label">{tx('Tình trạng', 'Condition')}</span>
                <strong className="ref-desc-meta-val">{gradeMeaningText}</strong>
              </div>
              <div>
                <span className="ref-desc-meta-label">{tx('Pin', 'Battery')}</span>
                <strong className="ref-desc-meta-val mono">
                  {product.battery !== null
                    ? `${product.battery}%`
                    : tx('Không áp dụng', 'Not applicable')}
                </strong>
              </div>
            </div>
          </section>
        </div>

        <ProductInformation key={product.id} product={product} />

        {relatedProducts.length > 0 && (
          <section
            className="ref-related-section"
            aria-label={tx('Sản phẩm khác', 'Other products')}
          >
            <div className="ref-related-header">
              <h2 className="ref-section-heading">{tx('Sản phẩm khác', 'Other products')}</h2>
              <Link to="/" className="ref-view-all-link">
                {tx('Xem tất cả', 'View all')}
              </Link>
            </div>

            <div className="ref-product-grid">
              {relatedProducts.map((item) => (
                <StoreProductCard
                  key={item.id}
                  product={item}
                  inCartQty={getQuantity(item.id)}
                  isJustAdded={relatedAddedId === item.id}
                  onQuickAdd={handleRelatedQuickAdd}
                  testIdPrefix="related-card"
                  includeCatalogTestIds={false}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      <StoreFooter />

      {toastName && (
        <div className="glass-toast" role="status" aria-live="polite">
          <Check size={16} color="var(--sea-green-dark-text)" aria-hidden="true" />
          <span>{tx(`Đã thêm ${toastName} vào giỏ`, `Added ${toastName} to cart`)}</span>
          <Link to="/cart" className="btn btn-primary btn-sm">
            {tx('Mở giỏ', 'View cart')}
          </Link>
        </div>
      )}

      {lightboxOpen && imgUrl && (
        <Modal
          wide
          initialFocusRef={lightboxCloseRef}
          label={tx(`Ảnh phóng to ${product.name}`, `Enlarged photo of ${product.name}`)}
          onClose={() => setLightboxOpen(false)}
        >
          <div className="lightbox-panel" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close-btn"
              aria-label={tx('Đóng ảnh phóng to', 'Close enlarged photo')}
              ref={lightboxCloseRef}
              onClick={() => setLightboxOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
            <img src={imgUrl} alt={product.name} />
            <div className="lightbox-caption">
              <strong>{product.name}</strong>
              <GradeBadge grade={product.grade} showMeaning />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
