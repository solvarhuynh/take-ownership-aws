import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import { Money } from '../components/Money';
import { useI18n } from '../context/LanguageContext';
import { getStatusLabel, localizeApiError } from '../format';
import type { PublicOrder } from '../types';

export function OrderLookupPage() {
  const { lang, tx } = useI18n();
  const [phone, setPhone] = useState('');
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState(false);
  const [searchedPhone, setSearchedPhone] = useState('');

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const cleaned = phone.trim();
    setOrders(null);
    setError(null);
    setValidationError(!/^0[0-9]{9}$/.test(cleaned));
    if (!/^0[0-9]{9}$/.test(cleaned)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const results = await api.lookupOrders(cleaned);
      setSearchedPhone(cleaned);
      setOrders(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find orders.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 860 }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '1.75rem' }}>
        {tx('Tra cứu đơn hàng', 'Order lookup')}
      </h1>

      <form className="panel" onSubmit={handleLookup} style={{ marginBottom: 24 }} noValidate>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field-group" style={{ flex: '1 1 220px', minWidth: 0 }}>
            <label className="field-label" htmlFor="lookup-phone">
              {tx('Số điện thoại đã dùng khi đặt hàng', 'Phone number used at checkout')}
            </label>
            <input
              id="lookup-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              disabled={loading}
              aria-invalid={validationError || Boolean(error)}
              aria-describedby={validationError || error ? 'lookup-error' : undefined}
              className="input-control mono"
              placeholder="0901234567"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setOrders(null);
                setError(null);
                setValidationError(false);
              }}
              data-testid="lookup-phone-input"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            data-testid="lookup-submit-button"
          >
            <Search size={16} aria-hidden="true" />
            {loading ? tx('Đang tìm…', 'Searching…') : tx('Tra cứu', 'Find orders')}
          </button>
        </div>
        {(error || validationError) && (
          <div id="lookup-error" className="field-error" role="alert" style={{ marginTop: 10 }}>
            {validationError
              ? tx('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.', 'Enter a 10-digit phone number starting with 0.')
              : localizeApiError(error!, lang)}
          </div>
        )}
      </form>

      {orders !== null && (
        <div className="panel" data-testid="lookup-results-panel">
          {orders.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
              {tx(
                'Chưa tìm thấy đơn hàng nào với số điện thoại ',
                'No orders found for phone number '
              )}
              <span className="mono">{searchedPhone}</span>.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {orders.map((order) => (
                <div
                  key={order.order_code}
                  style={{
                    background: 'var(--bg-page)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                  }}
                  data-testid={`lookup-order-${order.order_code}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                      marginBottom: 8,
                    }}
                  >
                    <div>
                      <span className="mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                        {order.order_code}
                      </span>
                      <span style={{ marginLeft: 10, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                        {new Date(order.created_at).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                      </span>
                    </div>
                    <span className={`status-badge status-${order.status}`}>
                      {getStatusLabel(order.status, lang)}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.9rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                    {order.lines.map((l) => `${l.product_name} × ${l.quantity}`).join(', ')}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>{tx('Tổng thanh toán (gồm vận chuyển)', 'Total (including shipping)')}</span>
                    <Money amount={order.total} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
