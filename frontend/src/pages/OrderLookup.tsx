import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import { Money } from '../components/Money';
import { ORDER_STATUS_LABELS } from '../format';
import type { PublicOrder } from '../types';

export function OrderLookupPage() {
  const [phone, setPhone] = useState('');
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.trim();
    if (!cleaned) {
      setError('Vui lòng nhập số điện thoại để tra cứu.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const results = await api.lookupOrders(cleaned);
      setOrders(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tra cứu đơn hàng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 860 }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '1.75rem' }}>Tra cứu đơn hàng</h1>

      <form className="panel" onSubmit={handleLookup} style={{ marginBottom: 24 }} noValidate>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field-group" style={{ flex: 1, minWidth: 240 }}>
            <label className="field-label" htmlFor="lookup-phone">
              Số điện thoại đã dùng khi đặt hàng
            </label>
            <input
              id="lookup-phone"
              type="tel"
              className="input-control mono"
              placeholder="0901234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              data-testid="lookup-phone-input"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            data-testid="lookup-submit-button"
          >
            <Search size={16} />
            {loading ? 'Đang tìm...' : 'Tra cứu'}
          </button>
        </div>
        {error && (
          <div className="field-error" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}
      </form>

      {orders !== null && (
        <div className="panel" data-testid="lookup-results-panel">
          {orders.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
              Chưa tìm thấy đơn hàng nào với số điện thoại <span className="mono">{phone.trim()}</span>.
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
                        {new Date(order.created_at).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <span className={`status-badge status-${order.status}`}>
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.9rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                    {order.lines.map((l) => `${l.product_name} × ${l.quantity}`).join(', ')}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>Tổng thanh toán (gồm vận chuyển)</span>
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
