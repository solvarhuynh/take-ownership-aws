import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { AdminOverviewStrip } from '../components/AdminOverviewStrip';
import { Money } from '../components/Money';
import { useI18n } from '../context/LanguageContext';
import { getStatusLabel, localizeApiError } from '../format';
import type { AdminOverview, Order, OrderStatus } from '../types';

const STATUS_OPTIONS: OrderStatus[] = ['New', 'Shipping', 'Completed', 'Cancelled'];

export function AdminOrdersPage() {
  const { lang, tx } = useI18n();
  const [orders, setOrders] = useState<Order[]>([]);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingCode, setUpdatingCode] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ords, ov] = await Promise.all([api.listOrders(), api.getAdminOverview()]);
      setOrders(ords);
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: orders.length };
    for (const s of STATUS_OPTIONS) counts[s] = 0;
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const handleStatusChange = async (orderCode: string, nextStatus: OrderStatus) => {
    setUpdatingCode(orderCode);
    setError(null);
    try {
      await api.updateOrderStatus(orderCode, nextStatus);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setUpdatingCode(null);
    }
  };

  return (
    <div className="container">
      <h1 style={{ margin: 0, marginBottom: 20, fontSize: '1.75rem' }}>
        {tx('Quản trị · Đơn hàng', 'Admin · Orders')}
      </h1>

      <AdminOverviewStrip overview={overview} />

      {error && (
        <div className="alert-error" role="alert">
          {localizeApiError(error, lang)}
        </div>
      )}

      <div className="panel">
        <div className="pill-group" style={{ marginBottom: 16 }} role="group" aria-label={tx('Lọc theo trạng thái đơn', 'Filter by order status')}>
          <button
            type="button"
            className={`filter-pill${statusFilter === 'ALL' ? ' active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            <span>{tx('Tất cả', 'All')}</span>
            <span className="pill-count">({statusCounts.ALL})</span>
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              className={`filter-pill${statusFilter === st ? ' active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              <span>{getStatusLabel(st, lang)}</span>
              <span className="pill-count">({statusCounts[st]})</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div>{tx('Đang tải danh sách đơn hàng…', 'Loading orders…')}</div>
        ) : filteredOrders.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--ink-muted)' }} data-testid="admin-orders-empty">
            {orders.length === 0
              ? tx('Chưa có đơn hàng nào.', 'No orders placed yet.')
              : tx('Không có đơn hàng nào ở trạng thái đang chọn.', 'No orders match the selected status.')}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="admin-orders-table">
              <thead>
                <tr>
                  <th>{tx('Mã đơn', 'Order code')}</th>
                  <th>{tx('Ngày tạo', 'Created')}</th>
                  <th>{tx('Khách hàng', 'Customer')}</th>
                  <th>{tx('Sản phẩm', 'Items')}</th>
                  <th>{tx('Phí giao hàng', 'Shipping')}</th>
                  <th>{tx('Tổng tiền', 'Total')}</th>
                  <th>{tx('Trạng thái', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.order_code} data-testid={`admin-order-row-${order.order_code}`}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {order.order_code}
                    </td>
                    <td style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                      {new Date(order.created_at).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.customer_name}</div>
                      <div className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        {order.customer_phone}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        {order.customer_email}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.88rem' }}>
                      {order.lines.map((line) => (
                        <div key={line.product_id}>
                          {line.product_name} × <span className="mono">{line.quantity}</span>
                        </div>
                      ))}
                    </td>
                    <td>
                      <Money amount={order.shipping_fee} />
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      <Money amount={order.total} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className={`status-badge status-${order.status}`}>
                          {getStatusLabel(order.status, lang)}
                        </span>
                        <select
                          aria-label={tx(
                            `Đổi trạng thái cho ${order.order_code}`,
                            `Change status for ${order.order_code}`
                          )}
                          className="select-control"
                          style={{ width: 'auto', padding: '6px 10px', fontSize: '0.85rem', background: 'var(--bg-panel)' }}
                          value={order.status}
                          disabled={order.status === 'Cancelled' || updatingCode !== null}
                          onChange={(e) =>
                            handleStatusChange(order.order_code, e.target.value as OrderStatus)
                          }
                          data-testid={`admin-order-status-select-${order.order_code}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {getStatusLabel(opt, lang)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
