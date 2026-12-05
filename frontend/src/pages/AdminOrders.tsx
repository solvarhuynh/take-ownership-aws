import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { AdminOverviewStrip } from '../components/AdminOverviewStrip';
import { Money } from '../components/Money';
import { ORDER_STATUS_LABELS } from '../format';
import type { AdminOverview, Order, OrderStatus } from '../types';

const STATUS_OPTIONS: OrderStatus[] = ['New', 'Shipping', 'Completed', 'Cancelled'];

export function AdminOrdersPage() {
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
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng.');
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
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn hàng.');
    } finally {
      setUpdatingCode(null);
    }
  };

  return (
    <div className="container">
      <h1 style={{ margin: '0 0 20px', fontSize: '1.75rem' }}>Quản trị · Đơn hàng</h1>

      <AdminOverviewStrip overview={overview} />

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="panel">
        <div className="pill-group" style={{ marginBottom: 16 }} role="group" aria-label="Lọc theo trạng thái đơn">
          <button
            type="button"
            className={`filter-pill${statusFilter === 'ALL' ? ' active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            <span>Tất cả</span>
            <span className="pill-count">({statusCounts.ALL})</span>
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              className={`filter-pill${statusFilter === st ? ' active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              <span>{ORDER_STATUS_LABELS[st]}</span>
              <span className="pill-count">({statusCounts[st]})</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div>Đang tải danh sách đơn hàng…</div>
        ) : filteredOrders.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--ink-muted)' }} data-testid="admin-orders-empty">
            {orders.length === 0
              ? 'Chưa có đơn hàng nào.'
              : 'Không có đơn hàng nào ở trạng thái đang chọn.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="admin-orders-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Ngày tạo</th>
                  <th>Khách hàng</th>
                  <th>Sản phẩm</th>
                  <th>Phí giao hàng</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.order_code} data-testid={`admin-order-row-${order.order_code}`}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {order.order_code}
                    </td>
                    <td style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                      {new Date(order.created_at).toLocaleString('vi-VN')}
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
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </span>
                        <select
                          aria-label={`Đổi trạng thái cho ${order.order_code}`}
                          className="select-control"
                          style={{ width: 'auto', padding: '6px 10px', fontSize: '0.85rem', background: '#FFFFFF' }}
                          value={order.status}
                          disabled={order.status === 'Cancelled' || updatingCode === order.order_code}
                          onChange={(e) =>
                            handleStatusChange(order.order_code, e.target.value as OrderStatus)
                          }
                          data-testid={`admin-order-status-select-${order.order_code}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {ORDER_STATUS_LABELS[opt]}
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
