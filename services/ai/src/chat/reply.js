import { categoryName } from '../categories.js';

// Local (template) replies, written from the products the api actually found.

export const formatVnd = (n) => `${Math.round(n).toLocaleString('vi-VN').replace(/,/g, '.')}đ`;

const short = (n) => {
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
  return formatVnd(n);
};

export function budgetText({ minPrice, maxPrice }) {
  if (minPrice && maxPrice) return `từ ${short(minPrice)} đến ${short(maxPrice)}`;
  if (maxPrice) return `dưới ${short(maxPrice)}`;
  if (minPrice) return `trên ${short(minPrice)}`;
  return '';
}

/** First spec lines of the product description ("CPU: …. RAM: …."), shortened. */
export function highlight(p) {
  const lines = String(p.shortDescription || '')
    .split('\n')
    .map((l) => l.trim().replace(/\.$/, ''))
    .filter((l) => l.includes(':'))
    .slice(0, 2);
  return lines.join(', ');
}

const SORT_TEXT = {
  'price-asc': 'giá tốt nhất trước',
  'price-desc': 'cao cấp nhất trước',
  'top-rated': 'được đánh giá cao nhất',
  'best-selling': 'bán chạy nhất',
};

const RELAXED_TEXT = {
  tag: 'đúng nhu cầu',
  keywords: 'đúng mẫu bạn hỏi',
  brand: 'đúng thương hiệu',
  budget: 'trong tầm giá này',
  widen: 'đúng ngân sách',
};

const HELP =
  'Mình là trợ lý Circuit, chuyên tư vấn laptop, PC, màn hình và linh kiện (CPU, VGA, RAM, SSD, mainboard, nguồn, vỏ case). ' +
  'Bạn cho mình biết bạn cần dùng để làm gì (chơi game, văn phòng, đồ họa…) và ngân sách khoảng bao nhiêu nhé.';

/** Reply for a conversation turn that needs no product search. */
export function nonSearchReply(intent) {
  if (intent.smalltalk === 'thanks')
    return 'Không có gì ạ! Nếu cần tư vấn thêm sản phẩm nào, bạn cứ nhắn mình nhé.';
  if (intent.smalltalk === 'greeting') return `Chào bạn! ${HELP}`;
  if (intent.outOfScope)
    return 'Circuit chỉ kinh doanh máy tính và linh kiện máy tính nên chưa có sản phẩm này. ' + HELP;
  if (intent.smalltalk === 'help') return HELP;
  return (
    'Mình chưa rõ bạn đang tìm sản phẩm nào. Bạn đang cần laptop, PC, màn hình hay linh kiện (CPU, VGA, RAM, SSD…)? ' +
    'Cho mình biết thêm nhu cầu và ngân sách để mình gợi ý chính xác hơn nhé.'
  );
}

/**
 * Reply that presents search results.
 * @param {object} intent   parsed intent
 * @param {object} result   { products, total, relaxed: string[] } from the api search
 */
export function searchReply(intent, { products, total, relaxed = [] }) {
  const what = intent.category ? categoryName(intent.category).toLowerCase() : 'sản phẩm';
  const parts = [what];
  if (intent.brand && !relaxed.includes('brand')) parts.push(intent.brand);
  if (intent.keywords?.length && !relaxed.includes('keywords')) parts.push(intent.keywords.join(', '));
  if (intent.useCase && !relaxed.includes('tag')) parts.push(`cho nhu cầu ${intent.useCase}`);
  const budget = relaxed.includes('budget') || relaxed.includes('widen') ? '' : budgetText(intent);
  if (budget) parts.push(budget);
  const asked = parts.join(' ');

  if (!products.length) {
    return (
      `Tiếc quá, hiện shop chưa có ${asked} còn kinh doanh. ` +
      'Bạn thử nới rộng ngân sách hoặc đổi tiêu chí khác, mình sẽ tìm lại ngay nhé.'
    );
  }

  const shown = products.slice(0, 3);
  const lines = shown.map((p) => {
    const spec = highlight(p);
    const price = `${p.minPrice !== p.maxPrice ? 'từ ' : ''}${formatVnd(p.minPrice)}`;
    const stock = p.inStock === false ? ' (tạm hết hàng)' : '';
    return `• ${p.name}: ${price}${stock}${spec ? `. ${spec}` : ''}`;
  });

  let intro;
  if (relaxed.length) {
    const missing = relaxed
      .map((r) => RELAXED_TEXT[r])
      .filter(Boolean)
      .join(', ');
    intro = `Shop chưa có mẫu khớp hoàn toàn (${missing}). Đây là những lựa chọn gần nhất mình tìm được:`;
  } else {
    const order = intent.sort && SORT_TEXT[intent.sort] ? `, sắp xếp ${SORT_TEXT[intent.sort]}` : '';
    intro = `Mình tìm thấy ${total} ${asked}${order}. Gợi ý nổi bật:`;
  }

  let tip = '';
  if (!intent.minPrice && !intent.maxPrice) tip = 'Bạn cho mình biết ngân sách để mình lọc sát hơn nhé.';
  else if (!intent.category) tip = 'Bạn đang cần loại sản phẩm nào để mình gợi ý chính xác hơn?';
  else if (total > shown.length) tip = 'Bấm vào sản phẩm để xem chi tiết, hoặc hỏi mình để so sánh các mẫu.';

  return [intro, ...lines, tip].filter(Boolean).join('\n');
}
