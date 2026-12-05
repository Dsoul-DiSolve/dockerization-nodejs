import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Camera, ImageUp, RotateCcw, ScanSearch, SearchX } from 'lucide-react';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';
import { CATEGORIES } from '../lib/categories.js';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/States.jsx';
import { ProductGrid } from '../components/product/ProductCard.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const categoryName = (slug) => CATEGORIES.find((c) => c.slug === slug)?.name || slug;
const pct = (n) => `${Math.round((n || 0) * 100)}%`;

const RELAXED_TEXT = { keywords: 'đúng mẫu', brand: 'đúng thương hiệu' };

/** Upload a photo of a computer product -> AI recognises it -> matching products from the catalogue. */
export default function ImageSearchPage() {
  useTitle('Tìm kiếm bằng hình ảnh');
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const search = useMutation({
    mutationFn: (file) => {
      const form = new FormData();
      form.append('image', file);
      return api.post('/ai/image-search', form);
    },
  });

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const pick = (file) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Ảnh tối đa 5MB');
      return;
    }
    setError('');
    setPreview(URL.createObjectURL(file));
    search.mutate(file);
  };

  const reset = () => {
    setPreview(null);
    setError('');
    search.reset();
    if (inputRef.current) inputRef.current.value = '';
  };

  const data = search.data;
  const detected = data?.detected;
  // Near-zero guesses (e.g. for a photo of a cat) are noise, not useful suggestions.
  const alternatives = (detected?.alternatives || []).filter((x) => x.confidence >= 0.05);

  return (
    <div className="container">
      <Breadcrumbs items={[{ label: 'Sản phẩm', to: '/products' }, { label: 'Tìm bằng hình ảnh' }]} />
      <div className="page-head">
        <div>
          <h1 className="page-title">Tìm kiếm bằng hình ảnh</h1>
          <p className="muted">
            Tải lên ảnh laptop, màn hình hay linh kiện. AI sẽ nhận diện loại sản phẩm và tìm các mẫu tương tự
            đang bán.
          </p>
        </div>
      </div>

      <div className="imgsearch">
        <div
          className={`imgsearch__drop${dragging ? ' is-dragging' : ''}${preview ? ' has-image' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0]);
          }}
        >
          {preview ? (
            <img src={preview} alt="Ảnh đã tải lên" className="imgsearch__preview" />
          ) : (
            <button type="button" className="imgsearch__empty" onClick={() => inputRef.current?.click()}>
              <ImageUp size={40} strokeWidth={1.5} />
              <strong>Kéo thả ảnh vào đây hoặc bấm để chọn</strong>
              <span className="muted small">JPG, PNG, WEBP · tối đa 5MB</span>
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={TYPES.join(',')}
            hidden
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>

        <div className="imgsearch__result">
          {error && <div className="alert alert--error">{error}</div>}
          {search.isError && <div className="alert alert--error">{search.error.message}</div>}

          {search.isPending && (
            <div className="imgsearch__status">
              <span className="spinner" aria-hidden="true" /> Đang phân tích ảnh…
            </div>
          )}

          {!preview && !search.isPending && (
            <ul className="imgsearch__tips muted small">
              <li>Chụp rõ sản phẩm, đủ sáng, hạn chế vật thể khác trong khung hình.</li>
              <li>Ảnh không lưu lại trên máy chủ, chỉ dùng để phân tích.</li>
            </ul>
          )}

          {detected && (
            <div className="imgsearch__detected">
              {detected.recognized ? (
                <>
                  <span className="muted small">AI nhận diện:</span>
                  <div className="imgsearch__label">
                    <ScanSearch size={20} />
                    <strong>{categoryName(detected.category)}</strong>
                    {detected.brand && <span>· {detected.brand}</span>}
                    {detected.model && <span>· {detected.model}</span>}
                    <span className="badge badge--info badge--plain">{pct(detected.confidence)}</span>
                  </div>
                </>
              ) : (
                <div className="imgsearch__label">
                  <SearchX size={20} />
                  <strong>Không nhận ra sản phẩm máy tính trong ảnh</strong>
                </div>
              )}
              {alternatives.length > 0 && (
                <div className="imgsearch__alts">
                  <span className="muted small">
                    {detected.recognized ? 'Hoặc có thể là:' : 'Gần giống nhất:'}
                  </span>
                  {alternatives.map((a) => (
                    <Link key={a.slug} to={`/products?category=${a.slug}`} className="chip">
                      {a.name || categoryName(a.slug)} · {pct(a.confidence)}
                    </Link>
                  ))}
                </div>
              )}
              <p className="muted small">
                Phân tích bởi {detected.source === 'gemini' ? 'Google Gemini' : 'mô hình CLIP chạy cục bộ'}
              </p>
            </div>
          )}

          {preview && (
            <div className="row" style={{ gap: 8 }}>
              <Button icon={<Camera size={16} />} onClick={() => inputRef.current?.click()}>
                Chọn ảnh khác
              </Button>
              <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={reset}>
                Làm lại
              </Button>
            </div>
          )}
        </div>
      </div>

      {data && detected?.recognized && (
        <section className="imgsearch__products">
          <div className="page-head">
            <h2 className="section-title">
              {data.total} sản phẩm {categoryName(detected.category).toLowerCase()}
              {data.relaxed?.length > 0 && (
                <span className="muted small">
                  {' '}
                  (chưa có mẫu{' '}
                  {data.relaxed
                    .map((r) => RELAXED_TEXT[r])
                    .filter(Boolean)
                    .join(', ')}
                  , hiển thị sản phẩm cùng loại)
                </span>
              )}
            </h2>
            {data.total > data.items.length && (
              <Link to={`/products?category=${detected.category}`} className="link">
                Xem tất cả
              </Link>
            )}
          </div>
          {data.items.length ? (
            <ProductGrid items={data.items} />
          ) : (
            <EmptyState title="Chưa có sản phẩm phù hợp" text="Hãy thử một ảnh khác." />
          )}
        </section>
      )}
    </div>
  );
}
