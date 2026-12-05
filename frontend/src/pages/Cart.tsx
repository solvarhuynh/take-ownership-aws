import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImageOff, Trash2 } from 'lucide-react';
import { api } from '../api';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateShipping,
  formatMoney,
  resolveImageUrl,
} from '../format';
import type { Product } from '../types';

export function CartPage() {
  const navigate = useNavigate();
  const { entries, setItemQuantity, removeFromCart } = useCart();

  const [productsById, setProductsById] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .listProducts()
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, Product> = {};
        for (const p of list) {
          map[p.id] = p;
        }
        setProductsById(map);
        setLoading(false);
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
  }, []);

  const hydratedLines = useMemo(() => {
    return entries
      .map((entry) => {
        const product = productsById[entry.productId];
        if (!product) return null;
        return {
          product,
          quantity: entry.quantity,
          lineTotal: product.price * entry.quantity,
          exceedsStock: entry.quantity > product.stock || product.stock <= 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [entries, productsById]);

  const subtotal = useMemo(
    () => hydratedLines.reduce((sum, line) => sum + line.lineTotal, 0),
    [hydratedLines]
  );
  const shipping = calculateShipping(subtotal);
  const total = subtotal + shipping;
  const hasStockConflict = hydratedLines.some((line) => line.exceedsStock);
  const shippingProgress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  if (loading) {
    return (
      <div className="container">
        <div className="panel">Đang tải giỏ hàng…</div>
      </div>
    );
  }

  if (entries.length === 0 || hydratedLines.length === 0) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center', padding: '48px 24px' }} data-testid="empty-cart">
          <h1 style={{ margin: '0 0 10px', fontSize: '1.5rem' }}>Giỏ hàng đang trống</h1>
          <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)' }}>
            Chọn laptop, điện thoại, máy tính bảng hoặc phụ kiện tại cửa hàng để bắt đầu đơn hàng.
          </p>
          <Link to="/" className="btn btn-primary">
            Xem danh sách thiết bị
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 style={{ margin: '0 0 20px', fontSize: '1.75rem' }}>Giỏ hàng</h1>
      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="two-col-layout">
        <div className="panel" data-testid="cart-lines-panel">
          {hydratedLines.map(({ product, quantity, lineTotal, exceedsStock }) => {
            const imgUrl = resolveImageUrl(product.image);
            return (
              <div
                key={product.id}
                className="cart-line"
                data-testid={`cart-line-${product.id}`}
              >
                <div className="cart-thumb">
                  {imgUrl ? (
                    <img src={imgUrl} alt={product.name} width={76} height={60} />
                  ) : (
                    <ImageOff size={20} color="var(--ink-muted)" aria-hidden="true" />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <Link
                    to={`/products/${product.id}`}
                    style={{ fontWeight: 700, fontSize: '1rem' }}
                  >
                    {product.name}
                  </Link>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
                    <GradeBadge grade={product.grade} />
                    <Money amount={product.price} />
                    <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      (còn {product.stock})
                    </span>
                  </div>
                  {exceedsStock && (
                    <div className="field-error" style={{ marginTop: 6 }} role="alert">
                      {product.stock === 0
                        ? 'Thiết bị này đã hết hàng. Vui lòng xoá khỏi giỏ để tiếp tục.'
                        : `Chỉ còn ${product.stock} máy trong kho. Vui lòng giảm số lượng.`}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                  <Money amount={lineTotal} testId={`cart-line-total-${product.id}`} />

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="qty-picker" style={{ background: '#FFFFFF' }}>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Giảm số lượng ${product.name}`}
                        style={{ background: 'var(--bg-page)' }}
                        disabled={quantity <= 1}
                        onClick={() => setItemQuantity(product.id, quantity - 1, product.stock)}
                        data-testid={`cart-qty-decrease-${product.id}`}
                      >
                        −
                      </button>
                      <span className="qty-value" data-testid={`cart-qty-value-${product.id}`}>
                        {quantity}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Tăng số lượng ${product.name}`}
                        style={{ background: 'var(--bg-page)' }}
                        disabled={quantity >= product.stock}
                        onClick={() => setItemQuantity(product.id, quantity + 1, product.stock)}
                        data-testid={`cart-qty-increase-${product.id}`}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`Xoá ${product.name}`}
                      onClick={() => removeFromCart(product.id)}
                      data-testid={`cart-remove-${product.id}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="panel" data-testid="cart-summary-panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>Tóm tắt đơn hàng</h2>

          <div className="summary-row">
            <span>Tạm tính</span>
            <Money amount={subtotal} testId="cart-subtotal" />
          </div>

          <div className="summary-row">
            <span>Phí vận chuyển</span>
            <Money amount={shipping} testId="cart-shipping" />
          </div>

          <div className="shipping-meter">
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-midnight)', fontWeight: 500 }}>
              {subtotal >= FREE_SHIPPING_THRESHOLD ? (
                <span style={{ color: 'var(--sea-green-dark-text)', fontWeight: 600 }}>
                  Đơn hàng đạt điều kiện miễn phí giao hàng.
                </span>
              ) : (
                <>
                  Mua thêm{' '}
                  <strong className="mono">{formatMoney(FREE_SHIPPING_THRESHOLD - subtotal)}</strong>{' '}
                  để miễn phí giao hàng.
                </>
              )}
            </div>
            <div className="shipping-meter-track" aria-hidden="true">
              <div className="shipping-meter-fill" style={{ width: `${shippingProgress}%` }} />
            </div>
          </div>

          <div className="summary-total">
            <span>Tổng cộng</span>
            <Money amount={total} testId="cart-total" />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 18 }}
            disabled={hasStockConflict}
            onClick={() => navigate('/checkout')}
            data-testid="cart-checkout-button"
          >
            Tiến hành đặt hàng
          </button>
        </aside>
      </div>
    </div>
  );
}
