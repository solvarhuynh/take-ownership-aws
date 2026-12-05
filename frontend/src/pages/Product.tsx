import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ImageOff, Maximize2, ShoppingBag, Truck, X } from 'lucide-react';
import { api } from '../api';
import { BatteryBar } from '../components/BatteryBar';
import { BatteryRing } from '../components/BatteryRing';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { Modal } from '../components/Modal';
import { ProductInformation } from '../components/ProductInformation';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import {
  FREE_SHIPPING_THRESHOLD,
  getCategoryLabel,
  getGradeMeaning,
  localizeApiError,
  resolveImageUrl,
} from '../format';
import type { GradeCode, Product } from '../types';

const GRADE_ORDER: GradeCode[] = ['A', 'B', 'C', 'Parts'];

const GRADE_DETAILS_VI: Record<GradeCode, string> = {
  A: 'Ngoại hình như mới, hầu như không có vết xước, hoạt động hoàn hảo.',
  B: 'Có vài vết xước nhẹ ở vỏ hoặc lưng, màn hình và tính năng hoạt động tốt.',
  C: 'Trầy xước rõ ở cạnh hoặc mặt đáy do sử dụng, phần cứng đã kiểm định ổn định.',
  Parts: 'Thiết bị có hư hỏng linh kiện chính, bán phục vụ sửa chữa hoặc lấy linh kiện.',
};

const GRADE_DETAILS_EN: Record<GradeCode, string> = {
  A: 'Like-new cosmetic condition with almost zero signs of wear, fully tested.',
  B: 'Light minor scratches on the casing or back, display and hardware work smoothly.',
  C: 'Visible wear along edges or base from prior use, hardware verified stable.',
  Parts: 'Major component defect, sold as-is for repair or spare parts harvesting.',
};

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { getQuantity, addToCart } = useCart();
  const { lang, tx } = useI18n();

  const [product, setProduct] = useState<Product | null>(null);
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

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAddedNotice(null);
    setQuantity(1);
    setGradeExpanded(false);
    setInspectedGrade(null);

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

  if (loading) {
    return (
      <div className="container">
        <div className="detail-grid" aria-busy="true">
          <div className="skeleton-card" style={{ height: 420 }}>
            <div className="skeleton-block" style={{ height: '100%' }} />
          </div>
          <div className="skeleton-card" style={{ height: 420 }}>
            <div className="skeleton-block" style={{ height: 22, width: '35%' }} />
            <div className="skeleton-block" style={{ height: 34, width: '75%' }} />
            <div className="skeleton-block" style={{ height: 140, width: '100%' }} />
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
  const qualifiesFreeShip = product.price >= FREE_SHIPPING_THRESHOLD;
  const activeGradeInfo = inspectedGrade ?? product.grade;
  const gradeMeaningText = getGradeMeaning(product.grade, lang);
  const gradePrefixText =
    product.grade === 'Parts'
      ? 'Parts'
      : lang === 'en'
        ? `Grade ${product.grade}`
        : `Loại ${product.grade}`;
  const gradeSummaryLabel = `${gradePrefixText} - ${gradeMeaningText}`;

  const updateQty = (next: number) => {
    setQuantity(next);
    setQtyAnimKey((k) => k + 1);
  };

  const handlePhotoMove = (e: React.MouseEvent<HTMLDivElement>) => {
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

  return (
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

      <div className="detail-grid">
        <div
          className={`detail-photo-panel${imgUrl ? ' zoomable' : ''}`}
          onMouseMove={imgUrl ? handlePhotoMove : undefined}
          onClick={() => {
            if (imgUrl) setLightboxOpen(true);
          }}
          role={imgUrl ? 'button' : undefined}
          tabIndex={imgUrl ? 0 : undefined}
          aria-label={imgUrl ? tx(`Phóng to ảnh ${product.name}`, `Zoom ${product.name} photo`) : undefined}
          onKeyDown={(e) => {
            if (imgUrl && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setLightboxOpen(true);
            }
          }}
        >
          {imgUrl ? (
            <>
              <img
                src={imgUrl}
                alt={product.name}
                width={560}
                height={420}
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
          {soldOut && <span className="sold-out-pill">{tx('Hết hàng', 'Sold out')}</span>}
        </div>

        <div className="panel detail-info-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="detail-stagger-1">
            <div className="product-category-tag" style={{ marginBottom: 4 }}>
              {getCategoryLabel(product.category, lang)}
            </div>
            <h1 style={{ margin: '0 0 10px', fontSize: '1.85rem' }} data-testid="product-detail-name">
              {product.name}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <Money
                amount={product.price}
                className="product-price"
                testId="product-detail-price"
              />
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.84rem',
                  color: qualifiesFreeShip ? 'var(--sea-green-dark-text)' : 'var(--ink-muted)',
                  fontWeight: 600,
                }}
              >
                <Truck size={15} aria-hidden="true" />
                {qualifiesFreeShip
                  ? tx('Miễn phí giao hàng cho thiết bị này', 'Free shipping on this device')
                  : tx(
                      'Phí giao hàng 30.000 ₫ (miễn phí từ 500.000 ₫)',
                      '30.000 ₫ shipping (free from 500.000 ₫)'
                    )}
              </span>
            </div>
          </div>

          <div
            className="detail-stagger-2"
            style={{
              background: 'var(--bg-page)',
              borderRadius: 'var(--radius-md)',
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700 }}>
                {tx('Báo cáo kiểm định', 'Inspection report')}
              </span>
              <button
                type="button"
                className={`grade-disclosure-btn grade-${product.grade}`}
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
                <span data-testid={`grade-badge-${product.grade}`}>{gradeSummaryLabel}</span>
                <span
                  className={`grade-disclosure-triangle${gradeExpanded ? ' open' : ''}`}
                  aria-hidden="true"
                >
                  ▼
                </span>
              </button>
            </div>

            {gradeExpanded && (
              <div
                id="grade-inspection-details"
                className="grade-disclosure-panel"
                data-testid="grade-disclosure-panel"
              >
                <div className="grade-scale" role="group" aria-label={tx('Thang phân loại ngoại hình', 'Condition grade scale')}>
                  {GRADE_ORDER.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`grade-scale-item${product.grade === g ? ' active' : ''}${inspectedGrade === g ? ' inspected' : ''}`}
                      onClick={() => setInspectedGrade(g === product.grade ? null : g)}
                    >
                      <div className="mono">
                        {g === 'Parts'
                          ? 'Parts'
                          : lang === 'en'
                            ? `Grade ${g}`
                            : `Loại ${g}`}
                      </div>
                      <div style={{ fontSize: '0.73rem', marginTop: 2 }}>
                        {getGradeMeaning(g, lang)}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grade-explain-note">
                  <strong>
                    {activeGradeInfo === 'Parts'
                      ? tx('Linh kiện', 'Parts')
                      : lang === 'en'
                        ? `Grade ${activeGradeInfo}`
                        : `Loại ${activeGradeInfo}`}{' '}
                    - {getGradeMeaning(activeGradeInfo, lang)}:
                  </strong>{' '}
                  {lang === 'en' ? GRADE_DETAILS_EN[activeGradeInfo] : GRADE_DETAILS_VI[activeGradeInfo]}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {product.battery !== null && (
                <BatteryRing battery={product.battery} size={64} strokeWidth={6} />
              )}
              <div style={{ flex: 1 }}>
                <BatteryBar battery={product.battery} />
              </div>
            </div>
          </div>

          <div className="detail-stagger-3">
            <h2 style={{ fontSize: '1rem', margin: '0 0 6px' }}>
              {tx('Mô tả thiết bị', 'Description')}
            </h2>
            <p style={{ margin: 0, color: 'var(--ink-muted)' }} data-testid="product-detail-description">
              {product.description ||
                tx(
                  'Thiết bị đã được kiểm tra kỹ thuật tại Take Ownership.',
                  'Checked and tested by Take Ownership.'
                )}
            </p>
          </div>

          <div
            className="detail-stagger-3"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'var(--bg-page)',
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <span style={{ fontWeight: 600 }}>{tx('Tồn kho hiện tại', 'Availability')}</span>
            {soldOut ? (
              <span
                style={{
                  background: 'var(--raspberry)',
                  color: '#FFFFFF',
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-pill)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                }}
                data-testid="product-detail-sold-out"
              >
                {tx('Hết hàng', 'Sold out')}
              </span>
            ) : (
              <span className="mono" style={{ fontWeight: 600 }} data-testid="product-detail-stock">
                {tx(`Còn ${product.stock} máy`, `${product.stock} in stock`)}
                {inCartQty > 0
                  ? tx(` (trong giỏ: ${inCartQty})`, ` (${inCartQty} in cart)`)
                  : ''}
              </span>
            )}
          </div>

          {!soldOut && (
            <div className="detail-stagger-4" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div className="qty-picker" aria-label={tx('Chọn số lượng', 'Quantity')}>
                <button
                  type="button"
                  className="qty-btn"
                  aria-label={tx('Giảm số lượng', 'Decrease quantity')}
                  disabled={quantity <= 1 || remainingStock <= 0}
                  onClick={() => updateQty(Math.max(1, quantity - 1))}
                  data-testid="product-qty-decrease"
                >
                  −
                </button>
                <span key={qtyAnimKey} className="qty-value qty-pop" data-testid="product-qty-value">
                  {remainingStock > 0 ? quantity : 0}
                </span>
                <button
                  type="button"
                  className="qty-btn"
                  aria-label={tx('Tăng số lượng', 'Increase quantity')}
                  disabled={quantity >= remainingStock}
                  onClick={() => updateQty(Math.min(remainingStock, quantity + 1))}
                  data-testid="product-qty-increase"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className={`btn btn-primary${justAdded ? ' btn-pulse-success' : ''}`}
                style={{ flex: 1 }}
                disabled={remainingStock <= 0}
                onClick={handleAdd}
                data-testid="product-add-to-cart-button"
              >
                {justAdded ? (
                  <>
                    <Check size={17} aria-hidden="true" />
                    <span>{tx('Đã thêm vào giỏ', 'Added to cart')}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag size={17} aria-hidden="true" />
                    <span>
                      {remainingStock <= 0
                        ? tx('Đã chọn tối đa tồn kho', 'All available stock in cart')
                        : tx('Thêm vào giỏ hàng', 'Add to cart')}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {addedNotice && (
            <div
              className="alert-info notice-slide-in"
              role="status"
              aria-live="polite"
              style={{
                marginBottom: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
              data-testid="added-to-cart-notice"
            >
              <span>{tx(`Đã thêm ${addedNotice} sản phẩm vào giỏ hàng.`, `Added ${addedNotice} item(s) to cart.`)}</span>
              <Link
                to="/cart"
                style={{ fontWeight: 700, textDecoration: 'underline', color: '#FFFFFF' }}
                data-testid="go-to-cart-link"
              >
                {tx('Xem giỏ hàng', 'View cart')}
              </Link>
            </div>
          )}
        </div>
      </div>

      <ProductInformation key={product.id} product={product} />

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
