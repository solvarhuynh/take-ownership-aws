export type CategorySlug = 'laptop' | 'dien-thoai' | 'may-tinh-bang' | 'phu-kien';
export type GradeCode = 'A' | 'B' | 'C' | 'Parts';
export type OrderStatus = 'New' | 'Shipping' | 'Completed' | 'Cancelled';

export interface LocalizedText {
  vi: string;
  en: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
  label_en: string;
  value_en: string;
}

export interface ProductDetails {
  overview: LocalizedText;
  note: LocalizedText;
  specifications: ProductSpecification[];
  sources: { label: string; url: string }[];
}

export interface Product {
  id: string;
  name: string;
  category: CategorySlug;
  grade: GradeCode;
  battery: number | null;
  price: number;
  stock: number;
  image: string | null;
  description: string;
  details?: ProductDetails | null;
}

export interface ProductInput {
  name: string;
  category: CategorySlug;
  grade: GradeCode;
  battery: number | null;
  price: number;
  stock: number;
  image: string | null;
  description: string;
  details?: ProductDetails | null;
}

export interface CartEntry {
  productId: string;
  quantity: number;
}

export interface OrderLine {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface PublicOrder {
  id: number;
  order_code: string;
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: OrderStatus;
  created_at: string;
  lines: OrderLine[];
}

export interface Order extends PublicOrder {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
}

export interface CreateOrderInput {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
  lines: { product_id: string; quantity: number }[];
}

export interface AdminOverview {
  revenue: number;
  order_count: number;
  low_stock_products: Product[];
}

export interface MetaResponse {
  categories: { slug: CategorySlug; label: string; name_vi: string }[];
  grades: { code: GradeCode; meaning: string; name_vi: string }[];
  statuses: OrderStatus[];
  images: string[];
  shipping: {
    free_threshold: number;
    standard_fee: number;
  };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  suggestedProducts?: Product[];
}

export interface ChatRequest {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  lang: 'vi' | 'en';
}

export interface ChatResponse {
  reply: string;
  mode: 'gemini' | 'local';
  suggested_products: Product[];
}
