import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { api } from '../api';
import { Money } from '../components/Money';
import { ORDER_STATUS_LABELS } from '../format';
import type { PublicOrder } from '../types';

export function ConfirmationPage() {
  const { orderCode } = useParams<{ orderCode: string }>();
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!orderCode) return;
    let cancelled = false;
    setLoading(true);
    api
      .getOrder(orderCode)
      .then((data) => {
        if (!cancelled) {
          setOrder(data);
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
  }, [orderCode]);

  const handleCopyCode = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.order_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard API refusal in headless contexts
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="panel">Đang tải thông tin xác nhận đơn hàng…</div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container">
        <div className="alert-error" role="alert">
          {error ?? 'Không tìm thấy đơn hàng.'}
        </div>
        <Link to="/" className="btn btn-secondary">
          Quay lại cửa hàng
        </Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <div className="panel" data-testid="order-confirmation-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CheckCircle2 size={28} color="var(--sea-green-dark-text)" aria-hidden="true" />
            <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Đã tiếp nhận đơn hàng</h1>
          </div>
          <span className={`status-badge status-${order.status}`}>
            {ORDER_STATUS_LABELS[order.status] ?? order.status}
          </span>
        </div>

        <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)' }}>
          Lưu lại mã đơn hàng để đối chiếu. Cửa hàng sẽ chuẩn bị thiết bị và liên hệ giao hàng cho
          bạn.
        </p>

        <div
          style={{
            background: 'var(--bg-page)',
            borderRadius: 'var(--radius-md)',
            padding: 18,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Mã đơn hàng
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <span
                className="mono"
                style={{ fontSize: '1.25rem', fontWeight: 700 }}
                data-testid="confirmation-order-code"
              >
                {order.order_code}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyCode}
                aria-label="Sao chép mã đơn hàng"
                data-testid="copy-order-code-button"
              >
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Tổng thanh toán
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
              <Money amount={order.total} testId="confirmation-order-total" />
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: '1.05rem', margin: '0 0 10px' }}>Chi tiết sản phẩm</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {order.lines.map((line) => (
              <div
                key={line.product_id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  background: 'var(--bg-page)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <span>
                  {line.product_name} × <span className="mono">{line.quantity}</span>
                </span>
                <Money amount={line.line_total} />
              </div>
            ))}
          </div>
          <div className="summary-row" style={{ marginTop: 10 }}>
            <span>Tạm tính</span>
            <Money amount={order.subtotal} />
          </div>
          <div className="summary-row">
            <span>Phí vận chuyển</span>
            <Money amount={order.shipping_fee} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-primary" data-testid="confirmation-continue-link">
            Tiếp tục mua sắm
          </Link>
          <Link to="/orders/lookup" className="btn btn-secondary">
            Tra cứu đơn hàng
          </Link>
        </div>
      </div>
    </div>
  );
}
