import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ImageOff, Maximize2, ShoppingBag, Truck, X } from 'lucide-react';
import { api } from '../api';
import { BatteryBar } from '../components/BatteryBar';
import { BatteryRing } from '../components/BatteryRing';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import {
  CATEGORY_LABELS,
  FREE_SHIPPING_THRESHOLD,
  GRADE_MEANINGS,
  resolveImageUrl,
} from '../format';
import type { GradeCode, Product } from '../types';

const GRADE_ORDER: GradeCode[] = ['A', 'B', 'C', 'Parts'];

const GRADE_DETAILS: Record<GradeCode, string> = {
  A: 'Ngoại hình như mới, hầu như không có vết xước, hoạt động hoàn hảo.',
  B: 'Có vài vết xước nhẹ ở vỏ hoặc lưng, màn hình và tính năng hoạt động tốt.',
  C: 'Trầy xước rõ ở cạnh hoặc mặt đáy do sử dụng, phần cứng đã kiểm định ổn định.',
  Parts: 'Thiết bị có hư hỏng linh kiện chính, bán phục vụ sửa chữa hoặc lấy linh kiện.',
};

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { getQuantity, addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [qtyAnimKey, setQtyAnimKey] = useState(0);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [inspectedGrade, setInspectedGrade] = useState<GradeCode | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAddedNotice(null);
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

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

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
          {error ?? 'Không tìm thấy sản phẩm.'}
        </div>
        <Link to="/" className="btn btn-secondary">
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại cửa hàng
        </Link>
      </div>
    );
  }

  const imgUrl = resolveImageUrl(product.image);
  const soldOut = product.stock <= 0;
  const qualifiesFreeShip = product.price >= FREE_SHIPPING_THRESHOLD;
  const activeGradeInfo = inspectedGrade ?? product.grade;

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
    setAddedNotice(`Đã thêm ${toAdd} sản phẩm vào giỏ hàng.`);
    setJustAdded(true);
    setQuantity(1);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <div className="container detail-page-enter">
      <nav className="breadcrumb" aria-label="Đường dẫn">
        <Link to="/" data-testid="back-to-store-link">
          Cửa hàng
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/?category=${encodeURIComponent(product.category)}`}>
          {CATEGORY_LABELS[product.category] ?? product.category}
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
          aria-label={imgUrl ? `Phóng to ảnh ${product.name}` : undefined}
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
                <span>Nhấn để phóng to</span>
              </span>
            </>
          ) : (
            <div className="no-photo-placeholder">
              <ImageOff size={32} aria-hidden="true" />
              <span>Chưa có ảnh</span>
            </div>
          )}
          {soldOut && <span className="sold-out-pill">Hết hàng</span>}
        </div>

        <div className="panel detail-info-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="detail-stagger-1">
            <div className="product-category-tag" style={{ marginBottom: 4 }}>
              {CATEGORY_LABELS[product.category] ?? product.category}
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
                  ? 'Miễn phí giao hàng cho thiết bị này'
                  : 'Phí giao hàng 30.000 ₫ (miễn phí từ 500.000 ₫)'}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span style={{ fontWeight: 700 }}>Báo cáo kiểm định</span>
              <GradeBadge grade={product.grade} showMeaning />
            </div>

            <div className="grade-scale" role="group" aria-label="Thang phân loại ngoại hình">
              {GRADE_ORDER.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`grade-scale-item${product.grade === g ? ' active' : ''}${inspectedGrade === g ? ' inspected' : ''}`}
                  onClick={() => setInspectedGrade(g === product.grade ? null : g)}
                >
                  <div className="mono">{g === 'Parts' ? 'Parts' : `Loại ${g}`}</div>
                  <div style={{ fontSize: '0.73rem', marginTop: 2 }}>{GRADE_MEANINGS[g]}</div>
                </button>
              ))}
            </div>

            <div className="grade-explain-note">
              <strong>
                {activeGradeInfo === 'Parts' ? 'Linh kiện' : `Loại ${activeGradeInfo}`} ·{' '}
                {GRADE_MEANINGS[activeGradeInfo]}:
              </strong>{' '}
              {GRADE_DETAILS[activeGradeInfo]}
            </div>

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
            <h2 style={{ fontSize: '1rem', margin: '0 0 6px' }}>Mô tả thiết bị</h2>
            <p style={{ margin: 0, color: 'var(--ink-muted)' }} data-testid="product-detail-description">
              {product.description || 'Thiết bị đã được kiểm tra kỹ thuật tại Take Ownership.'}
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
            <span style={{ fontWeight: 600 }}>Tồn kho hiện tại</span>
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
                Hết hàng
              </span>
            ) : (
              <span className="mono" style={{ fontWeight: 600 }} data-testid="product-detail-stock">
                Còn {product.stock} máy
                {inCartQty > 0 ? ` (trong giỏ: ${inCartQty})` : ''}
              </span>
            )}
          </div>

          {!soldOut && (
            <div className="detail-stagger-4" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div className="qty-picker" aria-label="Chọn số lượng">
                <button
                  type="button"
                  className="qty-btn"
                  aria-label="Giảm số lượng"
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
                  aria-label="Tăng số lượng"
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
                    <span>Đã thêm vào giỏ</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag size={17} aria-hidden="true" />
                    <span>{remainingStock <= 0 ? 'Đã chọn tối đa tồn kho' : 'Thêm vào giỏ hàng'}</span>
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
              <span>{addedNotice}</span>
              <Link
                to="/cart"
                style={{ fontWeight: 700, textDecoration: 'underline', color: '#FFFFFF' }}
                data-testid="go-to-cart-link"
              >
                Xem giỏ hàng
              </Link>
            </div>
          )}
        </div>
      </div>

      {lightboxOpen && imgUrl && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Ảnh phóng to ${product.name}`}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="lightbox-panel" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close-btn"
              aria-label="Đóng ảnh phóng to"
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
        </div>
      )}
    </div>
  );
}
