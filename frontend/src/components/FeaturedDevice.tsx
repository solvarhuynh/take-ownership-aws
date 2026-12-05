import type { CSSProperties } from 'react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ImageOff } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';
import { getGradeMeaning, hasNaturalBackdrop, resolveImageUrl } from '../format';
import type { Product } from '../types';
import { Money } from './Money';

interface FeaturedDeviceProps {
  products: Product[];
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
}

export function FeaturedDevice({ products, status, onRetry }: FeaturedDeviceProps) {
  const { lang, tx } = useI18n();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const featured = useMemo(() => {
    const available = products.filter((product) => product.stock > 0 && product.grade !== 'Parts');
    return (available.length ? available : products).slice(0, 4);
  }, [products]);
  const selected = featured.find((product) => product.id === selectedId) ?? featured[0];

  if (!selected) {
    return (
      <div className="device-passport-scene">
        <div className="device-passport device-passport-placeholder" aria-busy={status === 'loading'}>
          {status === 'loading' ? (
            <>
              <div className="skeleton-block" aria-hidden="true" />
              <p role="status">{tx('Đang tải hồ sơ thiết bị…', 'Loading device profiles…')}</p>
            </>
          ) : (
            <>
              <ImageOff size={36} aria-hidden="true" />
              <h2>{tx('Mỗi thiết bị, một hồ sơ rõ ràng.', 'A clear picture of every device.')}</h2>
              <p>
                {status === 'error'
                  ? tx(
                      'Chưa tải được thiết bị nổi bật. Hãy thử tải lại.',
                      'Featured devices could not be loaded. Try again.'
                    )
                  : tx(
                      'Cửa hàng đang cập nhật danh mục thiết bị.',
                      'The store is updating its device catalog.'
                    )}
              </p>
              {status === 'error' && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                  {tx('Tải lại hồ sơ', 'Retry profiles')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  }
  const image = resolveImageUrl(selected.image);
  const ambient = image && hasNaturalBackdrop(selected.image);

  return (
    <div className="device-passport-scene">
      <div className="device-passport">
        <div className="device-passport-heading">
          <span>
            <span className="device-status-dot" aria-hidden="true" />
            {tx('Hồ sơ thiết bị', 'Device profile')}
          </span>
          <span className="mono">#{selected.id}</span>
        </div>
        <div className="device-passport-main">
          <div
            className={`device-passport-photo${ambient ? ' has-ambient-photo' : ' is-cutout-photo'}`}
            style={ambient ? ({ '--photo-url': `url("${image}")` } as CSSProperties) : undefined}
          >
            {image ? (
              <img src={image} alt={selected.name} width={360} height={260} fetchPriority="high" />
            ) : (
              <ImageOff size={36} aria-label={tx('Chưa có ảnh', 'No photo')} />
            )}
          </div>
          <dl className="device-passport-facts">
            <div>
              <dt>{tx('Ngoại hình', 'Condition')}</dt>
              <dd className={`ref-dot-tone-${selected.grade}`}>
                {selected.grade === 'Parts' ? tx('Linh kiện', 'For parts') : selected.grade}
                <small>{getGradeMeaning(selected.grade, lang)}</small>
              </dd>
            </div>
            <div>
              <dt>{tx('Sức khỏe pin', 'Battery health')}</dt>
              <dd>
                <span className="mono">
                  {selected.battery !== null ? `${selected.battery}%` : '—'}
                </span>
                <small>
                  {selected.battery === null
                    ? tx('Không áp dụng', 'Not applicable')
                    : tx('Dung lượng tối đa', 'Maximum capacity')}
                </small>
              </dd>
            </div>
            <div>
              <dt>{tx('Sẵn có', 'Available')}</dt>
              <dd>
                <span className="mono">{selected.stock}</span>
                <small>
                  {tx('sản phẩm', selected.stock === 1 ? 'unit in stock' : 'units in stock')}
                </small>
              </dd>
            </div>
          </dl>
        </div>
        <div className="device-passport-info">
          <div>
            <h2>{selected.name}</h2>
            <Money amount={selected.price} />
          </div>
          <Link
            to={`/products/${selected.id}`}
            className="device-passport-link"
            data-testid="hero-spotlight-card"
            aria-label={tx(`Xem chi tiết ${selected.name}`, `View ${selected.name} details`)}
          >
            <ChevronRight size={24} aria-hidden="true" />
          </Link>
        </div>
        {featured.length > 1 && (
          <div
            className="device-passport-selector"
            role="group"
            aria-label={tx('Chọn thiết bị nổi bật', 'Choose featured device')}
          >
            <span>{tx('Khám phá thêm', 'More to explore')}</span>
            <div>
              {featured.map((product) => {
                const thumbnail = resolveImageUrl(product.image);
                return (
                  <button
                    key={product.id}
                    type="button"
                    className={selected.id === product.id ? 'is-active' : ''}
                    aria-pressed={selected.id === product.id}
                    aria-label={tx(`Xem ${product.name}`, `Show ${product.name}`)}
                    onClick={() => setSelectedId(product.id)}
                  >
                    {thumbnail ? (
                      <img src={thumbnail} alt="" width={44} height={36} />
                    ) : (
                      <ImageOff size={18} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
