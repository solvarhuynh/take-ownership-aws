import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImageOff, Trash2 } from 'lucide-react';
import { api } from '../api';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateShipping,
  formatMoney,
  localizeApiError,
  resolveImageUrl,
} from '../format';
import type { Product } from '../types';

export function CartPage() {
  const navigate = useNavigate();
  const { entries, setItemQuantity, removeFromCart } = useCart();
  const { lang, tx } = useI18n();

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
  const missingEntries = entries.filter((entry) => !productsById[entry.productId]);
  const hasStockConflict = missingEntries.length > 0 || hydratedLines.some((line) => line.exceedsStock);
  const shippingProgress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  if (loading) {
    return (
      <div className="container">
        <div className="panel" role="status">{tx('Đang tải giỏ hàng…', 'Loading cart…')}</div>
      </div>
    );
  }

  if (error) {
    return <div className="container"><div className="alert-error" role="alert">{localizeApiError(error, lang)}</div></div>;
  }

  if (entries.length === 0) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center', padding: '48px 24px' }} data-testid="empty-cart">
          <h1 style={{ margin: '0 0 10px', fontSize: '1.5rem' }}>
            {tx('Giỏ hàng đang trống', 'Your cart is empty')}
          </h1>
          <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)' }}>
            {tx(
              'Chọn laptop, điện thoại, máy tính bảng hoặc phụ kiện tại cửa hàng để bắt đầu đơn hàng.',
              'Browse refurbished laptops, phones, tablets, and accessories in the store.'
            )}
          </p>
          <Link to="/" className="btn btn-primary">
            {tx('Xem danh sách thiết bị', 'Browse devices')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 style={{ margin: '0 0 20px', fontSize: '1.75rem' }}>
        {tx('Giỏ hàng', 'Shopping cart')}
      </h1>

      <div className="two-col-layout">
        <div className="panel" data-testid="cart-lines-panel">
          {missingEntries.map((entry) => (
            <div className="unavailable-cart-line" key={entry.productId} data-testid={`cart-unavailable-${entry.productId}`}>
              <p role="alert">
                {tx(`Sản phẩm ${entry.productId} không còn trong cửa hàng.`, `Product ${entry.productId} is no longer available.`)}
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => removeFromCart(entry.productId)}>
                {tx('Xoá khỏi giỏ', 'Remove from cart')}
              </button>
            </div>
          ))}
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
                      {tx(`(còn ${product.stock})`, `(${product.stock} available)`)}
                    </span>
                  </div>
                  {exceedsStock && (
                    <div className="field-error" style={{ marginTop: 6 }} role="alert">
                      {product.stock === 0
                        ? tx(
                            'Thiết bị này đã hết hàng. Vui lòng xoá khỏi giỏ để tiếp tục.',
                            'This device is sold out. Remove it to continue.'
                          )
                        : tx(
                            `Chỉ còn ${product.stock} máy trong kho. Vui lòng giảm số lượng.`,
                            `Only ${product.stock} left in stock. Lower the quantity to continue.`
                          )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                  <Money amount={lineTotal} testId={`cart-line-total-${product.id}`} />

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="qty-picker" style={{ background: 'var(--bg-panel)' }}>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={tx(`Giảm số lượng ${product.name}`, `Decrease quantity of ${product.name}`)}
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
                        aria-label={tx(`Tăng số lượng ${product.name}`, `Increase quantity of ${product.name}`)}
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
                      aria-label={tx(`Xoá ${product.name}`, `Remove ${product.name}`)}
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
          <h2 style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
            {tx('Tóm tắt đơn hàng', 'Order summary')}
          </h2>

          <div className="summary-row">
            <span>{tx('Tạm tính', 'Subtotal')}</span>
            <Money amount={subtotal} testId="cart-subtotal" />
          </div>

          <div className="summary-row">
            <span>{tx('Phí vận chuyển', 'Shipping')}</span>
            <Money amount={shipping} testId="cart-shipping" />
          </div>

          <div className="shipping-meter">
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-primary)', fontWeight: 500 }}>
              {subtotal >= FREE_SHIPPING_THRESHOLD ? (
                <span style={{ color: 'var(--sea-green-dark-text)', fontWeight: 600 }}>
                  {tx(
                    'Đơn hàng đạt điều kiện miễn phí giao hàng.',
                    'Order qualifies for free shipping.'
                  )}
                </span>
              ) : (
                <>
                  {tx('Mua thêm ', 'Add ')}
                  <strong className="mono">{formatMoney(FREE_SHIPPING_THRESHOLD - subtotal)}</strong>
                  {tx(' để miễn phí giao hàng.', ' more for free shipping.')}
                </>
              )}
            </div>
            <div className="shipping-meter-track" aria-hidden="true">
              <div className="shipping-meter-fill" style={{ width: `${shippingProgress}%` }} />
            </div>
          </div>

          <div className="summary-total">
            <span>{tx('Tổng cộng', 'Total')}</span>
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
            {tx('Tiến hành đặt hàng', 'Proceed to checkout')}
          </button>
        </aside>
      </div>
    </div>
  );
}
