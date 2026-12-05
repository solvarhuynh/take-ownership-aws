import type { CategorySlug, GradeCode, OrderStatus } from './types';

export const FREE_SHIPPING_THRESHOLD = 500_000;
export const STANDARD_SHIPPING_FEE = 30_000;

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  laptop: 'Laptop',
  'dien-thoai': 'Điện thoại',
  'may-tinh-bang': 'Máy tính bảng',
  'phu-kien': 'Phụ kiện',
};

export const GRADE_MEANINGS: Record<GradeCode, string> = {
  A: 'Như mới',
  B: 'Trầy nhẹ',
  C: 'Trầy rõ',
  Parts: 'Lấy linh kiện',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  New: 'Mới',
  Shipping: 'Đang giao',
  Completed: 'Hoàn thành',
  Cancelled: 'Đã huỷ',
};

export function formatMoney(amount: number): string {
  const safeInt = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = safeInt < 0 ? '-' : '';
  const digits = Math.abs(safeInt).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped} ₫`;
}

export function calculateShipping(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}

export interface CheckoutFormFields {
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface CheckoutFormErrors {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
}

const PHONE_REGEX = /^0\d{9}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validateCheckoutFields(fields: CheckoutFormFields): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};
  const name = fields.name.trim();
  const phone = fields.phone.trim();
  const email = fields.email.trim();
  const address = fields.address.trim();

  if (!name) {
    errors.name = 'Vui lòng nhập họ và tên.';
  }
  if (!phone) {
    errors.phone = 'Vui lòng nhập số điện thoại.';
  } else if (!PHONE_REGEX.test(phone)) {
    errors.phone = 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0 (ví dụ 0901234567).';
  }
  if (!email) {
    errors.email = 'Vui lòng nhập địa chỉ email.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Email chưa đúng định dạng (ví dụ ten@domain.com).';
  }
  if (!address) {
    errors.address = 'Vui lòng nhập địa chỉ nhận hàng.';
  }

  return errors;
}

export function resolveImageUrl(image: string | null): string | null {
  if (!image) return null;
  if (image.startsWith('http://') || image.startsWith('https://') || image.startsWith('/')) {
    return image;
  }
  return `/${image}`;
}
