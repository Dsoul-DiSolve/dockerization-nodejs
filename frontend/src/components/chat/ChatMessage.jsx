import { Link } from 'react-router-dom';
import { formatPrice } from '../../lib/format.js';

/** Compact product row inside an assistant reply (filled once the AI returns products). */
function ChatProduct({ p, onNavigate }) {
  return (
    <Link to={`/products/${p.slug}`} className="chat-product" onClick={onNavigate}>
      {p.image ? (
        <img src={p.image} alt="" loading="lazy" width="48" height="48" />
      ) : (
        <span className="chat-product__ph" />
      )}
      <span className="chat-product__body">
        <span className="chat-product__name">{p.name}</span>
        <span className="chat-product__meta">
          {p.brand && <span>{p.brand}</span>}
          <span className="chat-product__price">
            {p.minPrice !== p.maxPrice && 'Từ '}
            {formatPrice(p.minPrice)}
          </span>
        </span>
        {p.inStock === false && <span className="chat-product__oos">Hết hàng</span>}
      </span>
    </Link>
  );
}

export default function ChatMessage({ message: m, onNavigate }) {
  return (
    <div className={`chat-msg chat-msg--${m.role}`}>
      <div className="chat-msg__bubble">{m.content}</div>
      {m.products?.length > 0 && (
        <div className="chat-msg__products">
          {m.products.map((p) => (
            <ChatProduct key={p.id || p.slug} p={p} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}
