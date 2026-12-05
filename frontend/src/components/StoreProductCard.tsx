import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ImageOff, Plus } from 'lucide-react';
import { Money } from './Money';
import { useI18n } from '../context/LanguageContext';
import { getGradeMeaning, hasNaturalBackdrop, resolveImageUrl } from '../format';
import type { Product } from '../types';

interface StoreProductCardProps {
  product: Product;
  inCartQty: number;
  isJustAdded?: boolean;
  onQuickAdd: (e: React.MouseEvent, product: Product) => void;
  testIdPrefix?: string;
  includeCatalogTestIds?: boolean;
}

export function StoreProductCard({
  product,
  inCartQty,
  isJustAdded = false,
  onQuickAdd,
  testIdPrefix = 'product-card',
  includeCatalogTestIds = true,
}: StoreProductCardProps) {
  const { lang, tx } = useI18n();
  const imgUrl = resolveImageUrl(product.image);
  const useAmbient = hasNaturalBackdrop(product.image);
  const soldOut = product.stock <= 0;
  const reachedCap = !soldOut && inCartQty >= product.stock;
  const gradeMeaning = getGradeMeaning(product.grade, lang);

  return (
    <article className={`ref-product-card${soldOut ? ' is-soldout' : ''}`}>
      <div
        className={`ref-card-media${imgUrl && useAmbient ? ' has-ambient-photo' : ' is-cutout-photo'}`}
        style={
          imgUrl && useAmbient
            ? ({ '--photo-url': `url("${imgUrl}")` } as React.CSSProperties)
            : undefined
        }
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={product.name}
            width={300}
            height={240}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="no-photo-placeholder">
            <ImageOff size={22} aria-hidden="true" />
            <span>{tx('Chưa có ảnh', 'No photo')}</span>
          </div>
        )}
      </div>

      <div className="ref-card-body">
        <div className="ref-card-grade-row">
          <span
            className={`ref-grade-chip ref-grade-${product.grade}`}
            data-testid={includeCatalogTestIds ? `grade-badge-${product.grade}` : undefined}
          >
            <span className="ref-grade-dot" aria-hidden="true" />
            <span>
              {product.grade === 'Parts' ? gradeMeaning : `${product.grade} · ${gradeMeaning}`}
            </span>
          </span>
        </div>

        <h3 className="ref-card-title">
          <Link
            to={`/products/${product.id}`}
            className="ref-card-link"
            data-testid={`${testIdPrefix}-${product.id}`}
          >
            {product.name}
          </Link>
        </h3>

        <div className="ref-card-meta">
          {product.battery !== null && (
            <>
              <span className="mono">
                {tx('Pin', 'Battery')} {product.battery}%
              </span>
              <span className="ref-meta-sep" aria-hidden="true">
                /
              </span>
            </>
          )}

          {soldOut ? (
            <span
              className="ref-stock-soldout"
              data-testid={includeCatalogTestIds ? `sold-out-badge-${product.id}` : undefined}
            >
              {tx('Hết hàng', 'Sold out')}
            </span>
          ) : product.stock <= 3 ? (
            <span className="ref-stock-low">
              {tx(`Còn ${product.stock} sản phẩm`, `${product.stock} in stock`)}
            </span>
          ) : (
            <span className="ref-stock-ok">
              {tx(`${product.stock} sản phẩm sẵn có`, `${product.stock} in stock`)}
            </span>
          )}
        </div>

        <div className="ref-card-footer">
          <Money amount={product.price} className={`ref-card-price${soldOut ? ' is-muted' : ''}`} />

          <button
            type="button"
            className={`ref-circle-add${isJustAdded ? ' is-added' : ''}`}
            disabled={soldOut || reachedCap}
            onClick={(e) => onQuickAdd(e, product)}
            aria-label={
              soldOut
                ? tx(`${product.name} đã hết hàng`, `${product.name} is sold out`)
                : reachedCap
                  ? tx(
                      `Đã đạt tối đa tồn kho ${product.name}`,
                      `Maximum stock in cart for ${product.name}`
                    )
                  : tx(`Thêm nhanh ${product.name} vào giỏ`, `Quick add ${product.name} to cart`)
            }
            data-testid={includeCatalogTestIds ? `quick-add-${product.id}` : undefined}
          >
            {isJustAdded ? (
              <Check size={16} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
