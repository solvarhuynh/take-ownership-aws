import { Link } from 'react-router-dom';
import { useI18n } from '../context/LanguageContext';

interface StoreFooterProps {
  onSelectCategory?: (slug: string) => void;
  onScrollToGrades?: () => void;
}

export function StoreFooter({ onSelectCategory, onScrollToGrades }: StoreFooterProps) {
  const { tx } = useI18n();

  const handleCategoryClick = (slug: string, e: React.MouseEvent) => {
    if (onSelectCategory) {
      e.preventDefault();
      onSelectCategory(slug);
    }
  };

  return (
    <footer className="ref-footer" aria-label={tx('Chân trang cửa hàng', 'Store footer')}>
      <div className="container ref-footer-inner">
        <div className="ref-footer-grid">
          <div className="ref-footer-brand-col">
            <Link to="/" className="ref-footer-brand">
              <span className="ref-brand-badge" aria-hidden="true">
                T.
              </span>
              <span className="ref-footer-brand-name">Take Ownership</span>
            </Link>
            <p className="ref-footer-tagline">
              {tx(
                'Máy cũ đã kiểm tra, ghi rõ tình trạng và pin.',
                'Checked refurbished devices with verified condition and battery.'
              )}
            </p>
          </div>

          <div className="ref-footer-col">
            <h3 className="ref-footer-heading">{tx('Danh mục', 'Categories')}</h3>
            <ul className="ref-footer-links">
              <li>
                <Link to="/?category=laptop" onClick={(e) => handleCategoryClick('laptop', e)}>
                  Laptop
                </Link>
              </li>
              <li>
                <Link
                  to="/?category=dien-thoai"
                  onClick={(e) => handleCategoryClick('dien-thoai', e)}
                >
                  {tx('Điện thoại', 'Phones')}
                </Link>
              </li>
              <li>
                <Link
                  to="/?category=may-tinh-bang"
                  onClick={(e) => handleCategoryClick('may-tinh-bang', e)}
                >
                  {tx('Máy tính bảng', 'Tablets')}
                </Link>
              </li>
              <li>
                <Link to="/?category=phu-kien" onClick={(e) => handleCategoryClick('phu-kien', e)}>
                  {tx('Phụ kiện', 'Accessories')}
                </Link>
              </li>
            </ul>
          </div>

          <div className="ref-footer-col">
            <h3 className="ref-footer-heading">{tx('Mua hàng', 'Shopping')}</h3>
            <ul className="ref-footer-links">
              <li>
                <Link to="/cart">{tx('Giỏ hàng', 'Shopping cart')}</Link>
              </li>
              <li>
                <Link to="/orders/lookup">{tx('Tra cứu đơn hàng', 'Order lookup')}</Link>
              </li>
              <li>
                {onScrollToGrades ? (
                  <button type="button" className="ref-footer-link-btn" onClick={onScrollToGrades}>
                    {tx('Tình trạng máy', 'Condition guide')}
                  </button>
                ) : (
                  <Link to="/#condition-guide">{tx('Tình trạng máy', 'Condition guide')}</Link>
                )}
              </li>
              <li>
                <Link to="/admin/products">{tx('Quản trị cửa hàng', 'Store admin')}</Link>
              </li>
            </ul>
          </div>

          <div className="ref-footer-col">
            <h3 className="ref-footer-heading">{tx('Giao hàng', 'Delivery')}</h3>
            <ul className="ref-footer-meta">
              <li>
                {tx('Miễn phí cho đơn từ ', 'Free shipping from ')}
                <strong className="mono">500.000 ₫</strong>
              </li>
              <li>
                {tx('Đơn dưới mức này: ', 'Orders below threshold: ')}
                <strong className="mono">30.000 ₫</strong>
              </li>
              <li>{tx('Thanh toán khi nhận hàng (COD)', 'Cash on delivery (COD)')}</li>
            </ul>
          </div>
        </div>

        <div className="ref-footer-bottom">
          <span>© 2026 Take Ownership</span>
        </div>
      </div>
    </footer>
  );
}
