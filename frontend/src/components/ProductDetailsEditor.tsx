import { useEffect, useRef } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';
import type { ProductDetails } from '../types';

export const emptyProductDetails = (): ProductDetails => ({
  overview: { vi: '', en: '' },
  note: { vi: '', en: '' },
  specifications: [],
  sources: [],
});

// Keep empty optional details as null, but require a complete label/value pair
// for any row the admin adds. React renders all content as plain text.
export function prepareProductDetails(details: ProductDetails | null): ProductDetails | null {
  if (!details) return null;
  const clean: ProductDetails = {
    overview: { vi: details.overview.vi.trim(), en: details.overview.en.trim() },
    note: { vi: details.note.vi.trim(), en: details.note.en.trim() },
    specifications: details.specifications.map((spec) => ({
      label: spec.label.trim(), value: spec.value.trim(),
      label_en: spec.label_en.trim(), value_en: spec.value_en.trim(),
    })),
    sources: details.sources.map((source) => ({ label: source.label.trim(), url: source.url.trim() })),
  };
  return clean.overview.vi || clean.overview.en || clean.note.vi || clean.note.en
    || clean.specifications.length || clean.sources.length ? clean : null;
}

export function ProductDetailsEditor({ value, onChange, disabled, error }: {
  value: ProductDetails | null;
  onChange: (value: ProductDetails | null) => void;
  disabled: boolean;
  error: string | null;
}) {
  const { tx } = useI18n();
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const details = value ?? emptyProductDetails();
  const changeText = (field: 'overview' | 'note', language: 'vi' | 'en', text: string) => {
    onChange({ ...details, [field]: { ...details[field], [language]: text } });
  };

  return (
    <details className="product-details-editor" open={error ? true : undefined}>
      <summary>
        <span>{tx('Thông tin chi tiết', 'Product details')} <small>{tx('Tùy chọn', 'Optional')}</small></span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <fieldset className="product-details-editor-fields" disabled={disabled}>
        <p className="editor-help">{tx('Nhập thông tin đã xác nhận cho đúng phiên bản sản phẩm. Để trống nếu chưa rõ.', 'Use verified information for this exact product variant. Leave unknown details blank.')}</p>
        {error && <div className="alert-error" role="alert" id="product-details-error" tabIndex={-1} ref={errorRef}>{error}</div>}

        <div className="field-group">
          <label className="field-label" htmlFor="prod-overview-vi">{tx('Tổng quan · Tiếng Việt', 'Overview · Vietnamese')}</label>
          <textarea id="prod-overview-vi" className="textarea-control" rows={4} maxLength={2000} value={details.overview.vi} onChange={(e) => changeText('overview', 'vi', e.target.value)} />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="prod-note-vi">{tx('Lưu ý trước khi mua · Tiếng Việt', 'Before you buy · Vietnamese')}</label>
          <textarea id="prod-note-vi" className="textarea-control" rows={3} maxLength={2000} value={details.note.vi} onChange={(e) => changeText('note', 'vi', e.target.value)} />
        </div>
        <details className="editor-translation">
          <summary>{tx('Bản tiếng Anh (tùy chọn)', 'English translation (optional)')}</summary>
          <div className="field-group">
            <label className="field-label" htmlFor="prod-overview-en">{tx('Tổng quan · Tiếng Anh', 'Overview · English')}</label>
            <textarea id="prod-overview-en" className="textarea-control" rows={4} maxLength={2000} value={details.overview.en} onChange={(e) => changeText('overview', 'en', e.target.value)} />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="prod-note-en">{tx('Lưu ý trước khi mua · Tiếng Anh', 'Before you buy · English')}</label>
            <textarea id="prod-note-en" className="textarea-control" rows={3} maxLength={2000} value={details.note.en} onChange={(e) => changeText('note', 'en', e.target.value)} />
          </div>
        </details>

        <div className="editor-section-heading">
          <h3>{tx('Thông số kỹ thuật', 'Specifications')}</h3>
          <span>{details.specifications.length}/40</span>
        </div>
        {details.specifications.map((spec, index) => (
          <div className="editor-spec" key={index}>
            <div className="editor-pair">
              <div className="field-group">
                <label className="field-label" htmlFor={`spec-label-${index}`}>{tx(`Tên thông số ${index + 1}`, `Specification ${index + 1}`)}</label>
                <input id={`spec-label-${index}`} className="input-control" maxLength={200} placeholder={tx('Ví dụ: Bộ nhớ RAM', 'e.g. Memory')} value={spec.label} onChange={(e) => onChange({ ...details, specifications: details.specifications.map((row, i) => i === index ? { ...row, label: e.target.value } : row) })} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor={`spec-value-${index}`}>{tx(`Giá trị ${index + 1}`, `Value ${index + 1}`)}</label>
                <input id={`spec-value-${index}`} className="input-control" maxLength={200} placeholder="8 GB" value={spec.value} onChange={(e) => onChange({ ...details, specifications: details.specifications.map((row, i) => i === index ? { ...row, value: e.target.value } : row) })} />
              </div>
              <button type="button" className="editor-remove" aria-label={tx(`Xóa thông số ${index + 1}`, `Remove specification ${index + 1}`)} onClick={() => onChange({ ...details, specifications: details.specifications.filter((_, i) => i !== index) })}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
            <details className="editor-translation">
              <summary>{tx('Tiếng Anh', 'English translation')}</summary>
              <div className="editor-pair editor-pair-translation">
                <div className="field-group">
                  <label className="field-label" htmlFor={`spec-label-en-${index}`}>{tx(`Tên tiếng Anh ${index + 1}`, `English label ${index + 1}`)}</label>
                  <input id={`spec-label-en-${index}`} className="input-control" maxLength={200} value={spec.label_en} onChange={(e) => onChange({ ...details, specifications: details.specifications.map((row, i) => i === index ? { ...row, label_en: e.target.value } : row) })} />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor={`spec-value-en-${index}`}>{tx(`Giá trị tiếng Anh ${index + 1}`, `English value ${index + 1}`)}</label>
                  <input id={`spec-value-en-${index}`} className="input-control" maxLength={200} value={spec.value_en} onChange={(e) => onChange({ ...details, specifications: details.specifications.map((row, i) => i === index ? { ...row, value_en: e.target.value } : row) })} />
                </div>
              </div>
            </details>
          </div>
        ))}
        <button type="button" className="btn btn-secondary btn-sm editor-add" disabled={details.specifications.length >= 40} onClick={() => onChange({ ...details, specifications: [...details.specifications, { label: '', value: '', label_en: '', value_en: '' }] })}><Plus size={15} aria-hidden="true" />{tx('Thêm thông số', 'Add specification')}</button>

        <div className="editor-section-heading">
          <h3>{tx('Nguồn tham khảo', 'References')}</h3>
          <span>{details.sources.length}/5</span>
        </div>
        <p className="editor-help">{tx('Liên kết đến trang thông số của hãng hoặc tài liệu bạn đã kiểm chứng.', 'Link to the manufacturer’s specifications or a source you have checked.')}</p>
        {details.sources.map((source, index) => (
          <div className="editor-pair" key={index}>
            <div className="field-group">
              <label className="field-label" htmlFor={`source-label-${index}`}>{tx(`Tên nguồn ${index + 1}`, `Source name ${index + 1}`)}</label>
              <input id={`source-label-${index}`} className="input-control" maxLength={200} value={source.label} onChange={(e) => onChange({ ...details, sources: details.sources.map((row, i) => i === index ? { ...row, label: e.target.value } : row) })} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor={`source-url-${index}`}>{tx(`Đường dẫn ${index + 1}`, `Source URL ${index + 1}`)}</label>
              <input id={`source-url-${index}`} className="input-control" type="url" maxLength={2048} placeholder="https://…" value={source.url} onChange={(e) => onChange({ ...details, sources: details.sources.map((row, i) => i === index ? { ...row, url: e.target.value } : row) })} />
            </div>
            <button type="button" className="editor-remove" aria-label={tx(`Xóa nguồn ${index + 1}`, `Remove source ${index + 1}`)} onClick={() => onChange({ ...details, sources: details.sources.filter((_, i) => i !== index) })}><Trash2 size={16} aria-hidden="true" /></button>
          </div>
        ))}
        <button type="button" className="btn btn-secondary btn-sm editor-add" disabled={details.sources.length >= 5} onClick={() => onChange({ ...details, sources: [...details.sources, { label: '', url: '' }] })}><Plus size={15} aria-hidden="true" />{tx('Thêm nguồn', 'Add reference')}</button>
      </fieldset>
    </details>
  );
}
