import type {
  AdminOverview,
  ChatRequest,
  ChatResponse,
  CreateOrderInput,
  MetaResponse,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  PublicOrder,
} from './types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
        ...init,
      });
    } catch (err) {
      if (attempt < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, attempt * 350));
        continue;
      }
      throw err;
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      let hasJsonDetail = false;
      try {
        const payload = await response.json();
        if (typeof payload?.detail === 'string') {
          message = payload.detail;
          hasJsonDetail = true;
        } else if (Array.isArray(payload?.detail) && payload.detail.length > 0) {
          message = payload.detail.map((e: { msg?: string }) => e.msg || '').join('; ');
          hasJsonDetail = true;
        }
      } catch {
        // Non-JSON error body (e.g. Vite dev proxy ECONNREFUSED during backend reload)
      }

      if (
        attempt < maxAttempts &&
        !hasJsonDetail &&
        [500, 502, 503, 504].includes(response.status)
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, attempt * 350));
        continue;
      }
      throw new Error(message);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return response.json() as Promise<T>;
  }

  throw new Error('Request failed');
}

export interface ProductQuery {
  search?: string;
  category?: string;
  grade?: string;
  sort?: string;
  in_stock?: boolean;
  min_battery?: number;
}

export const api = {
  getMeta(): Promise<MetaResponse> {
    return requestJson<MetaResponse>('/api/meta');
  },

  listProducts(query: ProductQuery = {}): Promise<Product[]> {
    const params = new URLSearchParams();
    if (query.search?.trim()) params.set('search', query.search.trim());
    if (query.category) params.set('category', query.category);
    if (query.grade) params.set('grade', query.grade);
    if (query.sort) params.set('sort', query.sort);
    if (query.in_stock) params.set('in_stock', 'true');
    if (typeof query.min_battery === 'number') {
      params.set('min_battery', String(query.min_battery));
    }
    const qs = params.toString();
    return requestJson<Product[]>(`/api/products${qs ? `?${qs}` : ''}`);
  },

  getProduct(id: string): Promise<Product> {
    return requestJson<Product>(`/api/products/${encodeURIComponent(id)}`);
  },

  createProduct(input: ProductInput): Promise<Product> {
    return requestJson<Product>('/api/products', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateProduct(id: string, input: ProductInput): Promise<Product> {
    return requestJson<Product>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  deleteProduct(id: string): Promise<void> {
    return requestJson<void>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createOrder(input: CreateOrderInput): Promise<Order> {
    return requestJson<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  listOrders(): Promise<Order[]> {
    return requestJson<Order[]>('/api/orders');
  },

  lookupOrders(phone: string): Promise<PublicOrder[]> {
    const params = new URLSearchParams({ phone: phone.trim() });
    return requestJson<PublicOrder[]>(`/api/orders/lookup?${params.toString()}`);
  },

  getOrder(orderCode: string): Promise<PublicOrder> {
    return requestJson<PublicOrder>(`/api/orders/${encodeURIComponent(orderCode)}`);
  },

  updateOrderStatus(orderCode: string, status: OrderStatus): Promise<Order> {
    return requestJson<Order>(`/api/orders/${encodeURIComponent(orderCode)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  getAdminOverview(): Promise<AdminOverview> {
    return requestJson<AdminOverview>('/api/admin/overview');
  },

  sendChat(input: ChatRequest): Promise<ChatResponse> {
    return requestJson<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
