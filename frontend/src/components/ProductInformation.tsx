import { ChevronDown, ExternalLink, Info } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';
import type { LocalizedText, Product, ProductSpecification } from '../types';

const PREVIEW_ROWS = 6;

export function ProductInformation({ product }: { product: Product }) {
  const { lang, tx } = useI18n();
  const localized = (text?: LocalizedText) => text?.[lang] || text?.vi || text?.en || '';
  const details = product.details;
  const overview = localized(details?.overview) || product.description;
  const note = localized(details?.note);
  const specifications = details?.specifications ?? [];
  const sources = details?.sources ?? [];

  const renderRows = (rows: ProductSpecification[]) => (
    <dl className="product-spec-list">
      {rows.map((spec) => (
        <div className="product-spec-row" key={spec.label}>
          <dt>{lang === 'en' ? spec.label_en || spec.label : spec.label}</dt>
          <dd>{lang === 'en' ? spec.value_en || spec.value : spec.value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section className="panel product-information" aria-labelledby="product-information-title">
      <header className="product-information-header">
        <h2 id="product-information-title">{tx('Chi tiết sản phẩm', 'Product details')}</h2>
        <p>{tx('Tìm hiểu cấu hình và những điều cần biết trước khi chọn mua.', 'A closer look at the specifications and what to know before buying.')}</p>
      </header>

      <div className="product-information-grid">
        <div className="product-overview">
          <h3>{tx('Tổng quan', 'Overview')}</h3>
          <p className="product-overview-copy" data-testid="product-overview">
            {overview || tx('Thông tin chi tiết đang được cập nhật. Vui lòng liên hệ cửa hàng để tìm hiểu thêm về sản phẩm.', 'Details are being updated. Please contact the store to learn more about this product.')}
          </p>

          {note && (
            <aside className="product-information-note" aria-label={tx('Lưu ý về sản phẩm', 'Product note')}>
              <Info size={18} aria-hidden="true" />
              <div>
                <h4>{tx('Lưu ý trước khi mua', 'Before you buy')}</h4>
                <p>{note}</p>
              </div>
            </aside>
          )}
        </div>

        <div className="product-specifications">
          <h3>{tx('Thông số kỹ thuật', 'Specifications')}</h3>
          {specifications.length > 0 ? (
            <>
              {renderRows(specifications.slice(0, PREVIEW_ROWS))}
              {specifications.length > PREVIEW_ROWS && (
                <details className="product-spec-disclosure">
                  <summary>
                    <span className="disclosure-closed-label">{tx(`Xem tất cả ${specifications.length} thông số`, `View all ${specifications.length} specifications`)}</span>
                    <span className="disclosure-open-label">{tx('Thu gọn thông số', 'Show fewer specifications')}</span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  {renderRows(specifications.slice(PREVIEW_ROWS))}
                </details>
              )}
            </>
          ) : (
            <p className="product-spec-empty">{tx('Cửa hàng đang bổ sung thông số. Vui lòng xác nhận cấu hình và phụ kiện đi kèm trước khi đặt hàng.', 'Specifications are being added. Please confirm the configuration and included accessories with the store before ordering.')}</p>
          )}

          {sources.length > 0 && (
            <div className="product-spec-sources">
              <span>{tx('Nguồn tham khảo', 'References')}</span>
              {sources.map((source, index) => (
                <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noopener noreferrer" aria-label={`${source.label}${tx(' (mở trong tab mới)', ' (opens in a new tab)')}`}>
                  {source.label}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
