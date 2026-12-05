import type { Language } from './context/LanguageContext';
import type { CategorySlug, GradeCode, OrderStatus } from './types';

export const FREE_SHIPPING_THRESHOLD = 500_000;
export const STANDARD_SHIPPING_FEE = 30_000;

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  laptop: 'Laptop',
  'dien-thoai': 'Điện thoại',
  'may-tinh-bang': 'Máy tính bảng',
  'phu-kien': 'Phụ kiện',
};

export const CATEGORY_LABELS_EN: Record<CategorySlug, string> = {
  laptop: 'Laptop',
  'dien-thoai': 'Phone',
  'may-tinh-bang': 'Tablet',
  'phu-kien': 'Accessory',
};

export const GRADE_MEANINGS: Record<GradeCode, string> = {
  A: 'Như mới',
  B: 'Trầy nhẹ',
  C: 'Trầy rõ',
  Parts: 'Lấy linh kiện',
};

export const GRADE_MEANINGS_EN: Record<GradeCode, string> = {
  A: 'Like new',
  B: 'Light wear',
  C: 'Visible wear',
  Parts: 'For parts',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  New: 'Mới',
  Shipping: 'Đang giao',
  Completed: 'Hoàn thành',
  Cancelled: 'Đã huỷ',
};

export function getCategoryLabel(slug: CategorySlug, lang: Language = 'vi'): string {
  return lang === 'en' ? CATEGORY_LABELS_EN[slug] ?? slug : CATEGORY_LABELS[slug] ?? slug;
}

export function getGradeMeaning(grade: GradeCode, lang: Language = 'vi'): string {
  return lang === 'en' ? GRADE_MEANINGS_EN[grade] : GRADE_MEANINGS[grade];
}

export function getStatusLabel(status: OrderStatus, lang: Language = 'vi'): string {
  return lang === 'en' ? status : ORDER_STATUS_LABELS[status] ?? status;
}

const API_ERRORS_VI: Record<string, string> = {
  'Product not found.': 'Không tìm thấy sản phẩm.',
  'Order not found.': 'Không tìm thấy đơn hàng.',
  'Cart is empty.': 'Giỏ hàng đang trống.',
  'Product name is required.': 'Vui lòng nhập tên sản phẩm.',
  'Quantity must be at least 1.': 'Số lượng phải từ 1 trở lên.',
  'Order amount exceeds the supported limit.': 'Giá trị đơn hàng vượt quá giới hạn cho phép.',
  'Accessories do not have a battery percentage.': 'Phụ kiện không có phần trăm pin.',
  'Battery percentage (0 to 100) is required for this category.': 'Vui lòng nhập phần trăm pin từ 0 đến 100.',
  'Battery percentage must be an integer from 0 to 100.': 'Phần trăm pin phải là số nguyên từ 0 đến 100.',
  'Product photo must be chosen from seed/images/.': 'Vui lòng chọn ảnh trong danh sách ảnh sản phẩm.',
  'Selected product photo must be an existing image in seed/images/.': 'Ảnh đã chọn không tồn tại. Vui lòng chọn ảnh khác.',
  'Unable to load products.': 'Không thể tải danh sách sản phẩm.',
  'Unable to save product.': 'Không thể lưu sản phẩm.',
  'Unable to delete product.': 'Không thể xoá sản phẩm.',
  'Unable to load orders.': 'Không thể tải danh sách đơn hàng.',
  'Unable to update order.': 'Không thể cập nhật trạng thái đơn hàng.',
  'Unable to place order.': 'Không thể tạo đơn hàng.',
  'Unable to find orders.': 'Không thể tra cứu đơn hàng.',
  'Cancelled orders cannot be moved back to an active status.': 'Không thể đổi trạng thái đơn hàng đã huỷ.',
};

export function localizeApiError(message: string, lang: Language): string {
  if (/Failed to fetch|Load failed|NetworkError/i.test(message)) {
    return lang === 'en'
      ? 'Unable to connect. Check your connection and try again.'
      : 'Không thể kết nối. Kiểm tra kết nối và thử lại.';
  }
  if (/^Request failed \((500|502|503|504)\)$/.test(message)) {
    return lang === 'en'
      ? 'Server is temporarily reloading. Please try again.'
      : 'Máy chủ đang khởi động lại tạm thời. Vui lòng thử tải lại.';
  }
  if (lang === 'en') return message;
  if (API_ERRORS_VI[message]) return API_ERRORS_VI[message];
  const soldOut = message.match(/^(.+) is sold out\.$/);
  if (soldOut) return `${soldOut[1]} đã hết hàng.`;
  const stock = message.match(/^Cannot buy (\d+) unit\(s\) of (.+); only (\d+) in stock\.$/);
  if (stock) return `Không thể mua ${stock[1]} sản phẩm ${stock[2]}; kho chỉ còn ${stock[3]}.`;
  const missing = message.match(/^Product '(.+)' was not found\.$/);
  if (missing) return `Sản phẩm ${missing[1]} không còn trong cửa hàng. Vui lòng cập nhật giỏ hàng.`;
  return 'Không thể thực hiện yêu cầu. Vui lòng kiểm tra thông tin và thử lại.';
}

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

const PHONE_REGEX = /^0[0-9]{9}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validateCheckoutFields(
  fields: CheckoutFormFields,
  lang: Language = 'vi'
): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};
  const name = fields.name.trim();
  const phone = fields.phone.trim();
  const email = fields.email.trim();
  const address = fields.address.trim();

  if (!name) {
    errors.name = lang === 'en' ? 'Full name is required.' : 'Vui lòng nhập họ và tên.';
  }
  if (!phone) {
    errors.phone = lang === 'en' ? 'Phone number is required.' : 'Vui lòng nhập số điện thoại.';
  } else if (!PHONE_REGEX.test(phone)) {
    errors.phone =
      lang === 'en'
        ? 'Phone number must be 10 digits starting with 0 (for example 0901234567).'
        : 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0 (ví dụ 0901234567).';
  }
  if (!email) {
    errors.email = lang === 'en' ? 'Email address is required.' : 'Vui lòng nhập địa chỉ email.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email =
      lang === 'en'
        ? 'Enter a valid email address like name@domain.com.'
        : 'Email chưa đúng định dạng (ví dụ ten@domain.com).';
  }
  if (!address) {
    errors.address =
      lang === 'en' ? 'Delivery address is required.' : 'Vui lòng nhập địa chỉ nhận hàng.';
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

export function hasNaturalBackdrop(image: string | null): boolean {
  if (!image) return false;
  return !/macbook-air-m1|ipad-9th-generation/i.test(image);
}
