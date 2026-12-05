import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ImageOff, ShoppingBag, Truck } from 'lucide-react';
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

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { getQuantity, addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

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
        <div className="panel">Đang tải thông tin thiết bị…</div>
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

  const handleAdd = () => {
    if (soldOut || remainingStock <= 0) return;
    const toAdd = Math.min(Math.max(1, quantity), remainingStock);
    addToCart(product, toAdd);
    setAddedNotice(`Đã thêm ${toAdd} sản phẩm vào giỏ hàng.`);
    setQuantity(1);
  };

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Đường dẫn">
        <Link to="/" data-testid="back-to-store-link">
          Cửa hàng
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/?category=${encodeURIComponent(product.category)}`}>
          {CATEGORY_LABELS[product.category] ?? product.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: 'var(--ink-midnight)', fontWeight: 600 }}>{product.name}</span>
      </nav>

      <div className="detail-grid">
        <div className="detail-photo-panel">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={product.name}
              width={560}
              height={420}
              fetchPriority="high"
            />
          ) : (
            <div className="no-photo-placeholder">
              <ImageOff size={32} aria-hidden="true" />
              <span>Chưa có ảnh</span>
            </div>
          )}
          {soldOut && <span className="sold-out-pill">Hết hàng</span>}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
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

            <div className="grade-scale" aria-label="Thang phân loại ngoại hình">
              {GRADE_ORDER.map((g) => (
                <div
                  key={g}
                  className={`grade-scale-item${product.grade === g ? ' active' : ''}`}
                >
                  <div className="mono">{g === 'Parts' ? 'Parts' : `Loại ${g}`}</div>
                  <div style={{ fontSize: '0.73rem', marginTop: 2 }}>{GRADE_MEANINGS[g]}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {product.battery !== null && (
                <BatteryRing battery={product.battery} size={62} strokeWidth={6} />
              )}
              <div style={{ flex: 1 }}>
                <BatteryBar battery={product.battery} />
              </div>
            </div>
          </div>

          <div>
            <h2 style={{ fontSize: '1rem', margin: '0 0 6px' }}>Mô tả thiết bị</h2>
            <p style={{ margin: 0, color: 'var(--ink-muted)' }} data-testid="product-detail-description">
              {product.description || 'Thiết bị đã được kiểm tra kỹ thuật tại Take Ownership.'}
            </p>
          </div>

          <div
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div className="qty-picker" aria-label="Chọn số lượng">
                <button
                  type="button"
                  className="qty-btn"
                  aria-label="Giảm số lượng"
                  disabled={quantity <= 1 || remainingStock <= 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  data-testid="product-qty-decrease"
                >
                  −
                </button>
                <span className="qty-value" data-testid="product-qty-value">
                  {remainingStock > 0 ? quantity : 0}
                </span>
                <button
                  type="button"
                  className="qty-btn"
                  aria-label="Tăng số lượng"
                  disabled={quantity >= remainingStock}
                  onClick={() => setQuantity((q) => Math.min(remainingStock, q + 1))}
                  data-testid="product-qty-increase"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={remainingStock <= 0}
                onClick={handleAdd}
                data-testid="product-add-to-cart-button"
              >
                <ShoppingBag size={17} aria-hidden="true" />
                {remainingStock <= 0 ? 'Đã chọn tối đa tồn kho' : 'Thêm vào giỏ hàng'}
              </button>
            </div>
          )}

          {addedNotice && (
            <div
              className="alert-info"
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
    </div>
  );
}
