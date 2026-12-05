import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Money } from '../components/Money';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/LanguageContext';
import {
  calculateShipping,
  localizeApiError,
  validateCheckoutFields,
} from '../format';
import type { Product } from '../types';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { entries, clearCart } = useCart();
  const { lang, tx } = useI18n();

  const [productsById, setProductsById] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [validationAttempted, setValidationAttempted] = useState(false);
  const errors = validationAttempted ? validateCheckoutFields({ name, phone, email, address }, lang) : {};

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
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
          setServerError(err.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hydratedLines = useMemo(() => {
    return entries
      .map((e) => {
        const product = productsById[e.productId];
        if (!product) return null;
        return {
          product,
          quantity: e.quantity,
          lineTotal: product.price * e.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [entries, productsById]);

  const subtotal = useMemo(
    () => hydratedLines.reduce((sum, l) => sum + l.lineTotal, 0),
    [hydratedLines]
  );
  const shipping = calculateShipping(subtotal);
  const total = subtotal + shipping;

  if (loading) {
    return (
      <div className="container">
        <div className="panel" role="status">{tx('Đang tải trang đặt hàng…', 'Loading checkout…')}</div>
      </div>
    );
  }

  if (serverError && hydratedLines.length === 0) {
    return <div className="container"><div className="alert-error" role="alert">{localizeApiError(serverError, lang)}</div></div>;
  }

  const hasUnavailableItems = hydratedLines.length !== entries.length || hydratedLines.some((line) => line.quantity > line.product.stock);
  if (entries.length === 0 || hasUnavailableItems) {
    return (
      <div className="container">
        <div className="panel" style={{ textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 10px', fontSize: '1.4rem' }}>
            {hasUnavailableItems
              ? tx('Vui lòng cập nhật giỏ hàng trước khi đặt hàng', 'Update your cart before checking out')
              : tx('Không có sản phẩm để đặt hàng', 'No items to check out')}
          </h1>
          <Link to={hasUnavailableItems ? '/cart' : '/'} className="btn btn-primary">
            {hasUnavailableItems ? tx('Quay lại giỏ hàng', 'Back to cart') : tx('Quay lại cửa hàng', 'Back to store')}
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setServerError(null);

    const validationErrors = validateCheckoutFields({ name, phone, email, address }, lang);
    setValidationAttempted(true);
    if (Object.keys(validationErrors).length > 0) {
      if (validationErrors.name) nameRef.current?.focus();
      else if (validationErrors.phone) phoneRef.current?.focus();
      else if (validationErrors.email) emailRef.current?.focus();
      else if (validationErrors.address) addressRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createOrder({
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        customer_email: email.trim(),
        customer_address: address.trim(),
        lines: entries.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
      });
      clearCart();
      navigate(`/orders/${encodeURIComponent(created.order_code)}`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <h1 style={{ margin: '0 0 20px', fontSize: '1.75rem' }}>
        {tx('Đặt hàng', 'Checkout')}
      </h1>
      {serverError && (
        <div className="alert-error" role="alert" data-testid="checkout-server-error">
          {localizeApiError(serverError, lang)}
        </div>
      )}

      <div className="two-col-layout">
        <form
          className="panel"
          onSubmit={handleSubmit}
          noValidate
          data-testid="checkout-form"
        >
          <h2 style={{ margin: '0 0 10px', fontSize: '1.2rem' }}>
            {tx('Thông tin nhận hàng', 'Delivery details')}
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
            {tx(
              'Thanh toán khi nhận hàng sau khi kiểm tra máy. Vui lòng điền đủ bốn trường dưới đây.',
              'Pay upon delivery after inspecting your device. All four fields are required.'
            )}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="customer-name">
                {tx('Họ và tên', 'Full name')}
              </label>
              <input
                ref={nameRef}
                id="customer-name"
                name="name"
                type="text"
                autoComplete="name"
                className="input-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tx('Nguyễn Văn A', 'Full name')}
                aria-describedby={errors.name ? 'checkout-name-error' : undefined}
                aria-invalid={Boolean(errors.name)}
                data-testid="checkout-name-input"
              />
              {errors.name && (
                <span id="checkout-name-error" className="field-error" role="alert" data-testid="checkout-name-error">
                  {errors.name}
                </span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="customer-phone">
                {tx('Số điện thoại', 'Phone number')}
              </label>
              <input
                ref={phoneRef}
                id="customer-phone"
                name="tel"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                spellCheck={false}
                className="input-control mono"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567…"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'checkout-phone-error' : undefined}
                data-testid="checkout-phone-input"
              />
              {errors.phone && (
                <span id="checkout-phone-error" className="field-error" role="alert" data-testid="checkout-phone-error">
                  {errors.phone}
                </span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="customer-email">
                Email
              </label>
              <input
                ref={emailRef}
                id="customer-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                className="input-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com…"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'checkout-email-error' : undefined}
                data-testid="checkout-email-input"
              />
              {errors.email && (
                <span id="checkout-email-error" className="field-error" role="alert" data-testid="checkout-email-error">
                  {errors.email}
                </span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="customer-address">
                {tx('Địa chỉ giao hàng', 'Delivery address')}
              </label>
              <textarea
                ref={addressRef}
                id="customer-address"
                name="street-address"
                autoComplete="street-address"
                rows={3}
                className="textarea-control"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={tx('123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', 'Street, district, city')}
                aria-invalid={Boolean(errors.address)}
                aria-describedby={errors.address ? 'checkout-address-error' : undefined}
                data-testid="checkout-address-input"
              />
              {errors.address && (
                <span id="checkout-address-error" className="field-error" role="alert" data-testid="checkout-address-error">
                  {errors.address}
                </span>
              )}
            </div>

            <div className="checkout-actions">
              <Link to="/cart" className="btn btn-secondary">
                {tx('Quay lại giỏ hàng', 'Back to cart')}
              </Link>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={submitting}
                data-testid="checkout-submit-button"
              >
                {submitting
                  ? tx('Đang gửi đơn…', 'Placing order…')
                  : tx('Xác nhận đặt hàng', 'Place order')}
              </button>
            </div>
          </div>
        </form>

        <aside className="panel" data-testid="checkout-summary-panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
            {tx('Sản phẩm trong đơn', 'Items in order')}
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {hydratedLines.map(({ product, quantity, lineTotal }) => (
              <div
                key={product.id}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: '0.93rem' }}
              >
                <span>
                  {product.name} × <span className="mono">{quantity}</span>
                </span>
                <Money amount={lineTotal} />
              </div>
            ))}
          </div>

          <div className="summary-row">
            <span>{tx('Tạm tính', 'Subtotal')}</span>
            <Money amount={subtotal} />
          </div>
          <div className="summary-row">
            <span>{tx('Phí vận chuyển', 'Shipping')}</span>
            <Money amount={shipping} />
          </div>
          <div className="summary-total">
            <span>{tx('Tổng cộng', 'Total')}</span>
            <Money amount={total} testId="checkout-total" />
          </div>
        </aside>
      </div>
    </div>
  );
}
