import { useI18n } from '../context/LanguageContext';
import { formatMoney } from '../format';
import type { AdminOverview } from '../types';

export function AdminOverviewStrip({ overview }: { overview: AdminOverview | null }) {
  const { tx } = useI18n();
  if (!overview) return null;

  return (
    <section aria-label={tx('Tổng quan cửa hàng', 'Shop overview')} data-testid="admin-overview-section">
      <div className="kpi-grid">
        <div className="kpi-card kpi-green">
          <div className="kpi-label">{tx('Doanh thu (trừ đơn đã huỷ)', 'Revenue (excl. cancelled)')}</div>
          <div className="kpi-value" data-testid="admin-overview-revenue">
            {formatMoney(overview.revenue)}
          </div>
        </div>
        <div className="kpi-card kpi-marigold">
          <div className="kpi-label">{tx('Tổng số đơn hàng', 'Total orders')}</div>
          <div className="kpi-value" data-testid="admin-overview-order-count">
            {overview.order_count}
          </div>
        </div>
        <div className="kpi-card kpi-coral">
          <div className="kpi-label">{tx('Thiết bị sắp hết hàng (tồn ≤ 3)', 'Low stock devices (≤ 3)')}</div>
          <div className="kpi-value" data-testid="admin-overview-low-stock-count">
            {overview.low_stock_products.length}
          </div>
        </div>
      </div>

      {overview.low_stock_products.length > 0 && (
        <div
          className="panel"
          style={{ marginBottom: 24, padding: '16px 20px' }}
          data-testid="admin-low-stock-list"
        >
          <div style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: 8 }}>
            {tx(
              'Danh sách thiết bị tồn kho thấp (≤ 3 máy, gồm cả máy đã hết hàng):',
              'Devices running low (stock ≤ 3, including sold out):'
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {overview.low_stock_products.map((p) => (
              <span
                key={p.id}
                style={{
                  background: p.stock === 0 ? 'var(--raspberry)' : 'var(--bg-page)',
                  color: p.stock === 0 ? '#FFFFFF' : 'var(--ink-primary)',
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {p.name} ·{' '}
                <span className="mono">
                  {p.stock === 0
                    ? tx('Hết hàng (0)', 'Sold out (0)')
                    : tx(`Còn ${p.stock}`, `${p.stock} left`)}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
