import { useState } from 'react';
import { useI18n } from '../context/LanguageContext';

const PHOTO_CREDITS = [
  { file: 'macbook-air-m1.jpg', device: 'MacBook Air (M1)', author: 'L', license: 'CC BY-SA 4.0' },
  { file: 'thinkpad-t14.jpg', device: 'Lenovo ThinkPad T14', author: 'Edvard10', license: 'CC0' },
  { file: 'dell-xps-13.jpg', device: 'Dell XPS 13 (9350)', author: 'Green-Curtain', license: 'CC BY-SA 4.0' },
  { file: 'iphone-13-pro.jpg', device: 'iPhone 13 Pro', author: 'Hajoon0102', license: 'CC BY-SA 4.0' },
  { file: 'pixel-6.jpg', device: 'Google Pixel 6', author: 'IXTA9839', license: 'CC BY-SA 4.0' },
  { file: 'fairphone-4.jpg', device: 'Fairphone 4', author: 'Mirko Grünenthal', license: 'CC0' },
  { file: 'ipad-9th-generation.jpg', device: 'iPad 10.2-inch', author: 'Piscopro', license: 'CC BY-SA 4.0' },
  { file: 'galaxy-tab-s8-ultra.jpg', device: 'Samsung Galaxy Tab S8 Ultra', author: 'Dylan240', license: 'CC0' },
  { file: 'usb-c-charger-20w.jpg', device: 'Baseus 20 W USB-C charger', author: 'Imgrenb', license: 'CC0' },
  { file: 'airpods-pro.jpg', device: 'AirPods Pro (2nd generation)', author: 'Hajoon0102', license: 'CC BY-SA 4.0' },
];

export function Footer() {
  const [showCredits, setShowCredits] = useState(false);
  const { tx } = useI18n();

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <span>
            {tx(
              'Take Ownership · Laptop, điện thoại, máy tính bảng và phụ kiện tân trang đã kiểm định.',
              'Take Ownership · Checked and refurbished laptops, phones, tablets, and accessories.'
            )}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowCredits((prev) => !prev)}
            data-testid="footer-credits-toggle"
          >
            {showCredits
              ? tx('Ẩn nguồn ảnh', 'Hide photo credits')
              : tx('Nguồn ảnh thiết bị', 'Photo credits')}
          </button>
        </div>

        {showCredits && (
          <div style={{ marginTop: 14, fontSize: '0.82rem' }} data-testid="footer-credits-panel">
            <p style={{ margin: '0 0 8px' }}>
              {tx(
                'Ảnh thiết bị mẫu sử dụng từ Wikimedia Commons theo giấy phép tương ứng:',
                'Sample device photos are from Wikimedia Commons under their respective licenses:'
              )}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 6 }}>
              {PHOTO_CREDITS.map((c) => (
                <div key={c.file}>
                  <strong>{c.device}</strong> — {c.author} ({c.license})
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}
