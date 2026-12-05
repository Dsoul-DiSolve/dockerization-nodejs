import { CATEGORIES } from '../categories.js';
import { fold, hasPhrase } from '../text.js';

// Rule-based understanding of a shopping request (the local, key-free path). It turns
// "laptop gaming dưới 30 triệu" into catalogue filters; the api runs the search and the
// reply is written from the real results, so the assistant never invents products.

// Tags that actually exist per category in the catalogue (a tag filter outside this list
// would always return nothing).
const TAGS = {
  laptop: [
    'creator',
    'doanh-nhan',
    'gaming',
    'high-refresh',
    'macos',
    'oled',
    'rtx',
    'sinh-vien',
    'ultrabook',
    'van-phong',
    'workstation',
  ],
  'desktop-pc': ['creator', 'doanh-nghiep', 'gaming', 'gia-dinh', 'macos', 'mini-pc', 'rtx', 'van-phong'],
  monitor: ['4k', 'curved', 'do-hoa', 'gaming', 'high-refresh', 'kvm', 'sinh-vien', 'van-phong'],
  cpu: ['3d-vcache', 'am5', 'gaming', 'gia-re', 'lga1700', 'lga1851', 'workstation'],
  gpu: ['2k', '4k', 'gaming', 'gia-re', 'radeon', 'rtx', 'sff', 'workstation'],
  ram: ['ddr4', 'ddr5', 'gaming', 'gia-re', 'laptop', 'oc', 'rgb', 'van-phong'],
  storage: ['creator', 'gaming', 'gia-re', 'hdd', 'luu-tru', 'nas', 'nvme', 'pcie4', 'sata', 'van-phong'],
  mainboard: ['am5', 'ddr5', 'gaming', 'gia-re', 'lga1700', 'micro-atx', 'oc', 'van-phong'],
  psu: ['80-plus-gold', '80-plus-platinum', 'gia-re', 'high-end', 'modular', 'rgb', 'silent'],
  'pc-case': ['airflow', 'gia-re', 'mid-tower', 'rgb', 'showcase', 'thiet-ke'],
};

// Use cases: words -> label shown in the reply + preferred tag(s), first one that exists wins.
const USE_CASES = [
  {
    label: 'chơi game',
    words: ['game', 'gaming', 'choi game', 'esport', 'esports', 'fps'],
    tags: ['gaming'],
  },
  {
    label: 'đồ họa, thiết kế',
    words: [
      'do hoa',
      'thiet ke',
      'design',
      'dung phim',
      'edit video',
      'render',
      'sang tao',
      'photoshop',
      'creator',
      'chinh anh',
      'lam phim',
    ],
    tags: ['creator', 'do-hoa', 'workstation'],
  },
  {
    label: 'văn phòng',
    words: ['van phong', 'lam viec', 'office', 'ke toan', 'word', 'excel'],
    tags: ['van-phong', 'doanh-nghiep'],
  },
  {
    label: 'học tập',
    words: ['sinh vien', 'hoc sinh', 'hoc tap', 'di hoc', 'hoc online'],
    tags: ['sinh-vien', 'van-phong'],
  },
  { label: 'doanh nhân', words: ['doanh nhan', 'cong tac', 'sang trong'], tags: ['doanh-nhan', 'ultrabook'] },
  {
    label: 'mỏng nhẹ',
    words: ['mong nhe', 'gon nhe', 'trong luong nhe', 'di chuyen nhieu'],
    tags: ['ultrabook', 'mini-pc', 'sff'],
  },
  { label: 'gia đình', words: ['gia dinh', 'giai tri', 'xem phim'], tags: ['gia-dinh', 'van-phong'] },
  {
    label: 'máy trạm',
    words: [
      'may tram',
      'workstation',
      'tri tue nhan tao',
      'train ai',
      'chay ai',
      'machine learning',
      'deep learning',
    ],
    tags: ['workstation'],
  },
  { label: 'màn hình cong', words: ['man hinh cong', 'curved'], tags: ['curved'] },
  {
    label: 'tần số quét cao',
    words: ['tan so quet cao', '144hz', '165hz', '180hz', '240hz', '360hz'],
    tags: ['high-refresh', 'gaming'],
  },
  { label: 'OLED', words: ['oled'], tags: ['oled'] },
  { label: '4K', words: ['4k'], tags: ['4k'] },
  { label: 'RGB', words: ['rgb', 'led'], tags: ['rgb'] },
  { label: 'chạy êm', words: ['chay em', 'yen tinh', 'silent', 'khong on'], tags: ['silent'] },
  { label: 'modular', words: ['modular'], tags: ['modular'] },
];

const BRANDS = {
  asus: 'ASUS',
  rog: 'ASUS',
  tuf: 'ASUS',
  zenbook: 'ASUS',
  vivobook: 'ASUS',
  acer: 'Acer',
  predator: 'Acer',
  nitro: 'Acer',
  aspire: 'Acer',
  swift: 'Acer',
  apple: 'Apple',
  macbook: 'Apple',
  mac: 'Apple',
  imac: 'Apple',
  dell: 'Dell',
  alienware: 'Dell',
  xps: 'Dell',
  inspiron: 'Dell',
  latitude: 'Dell',
  hp: 'HP',
  omen: 'HP',
  pavilion: 'HP',
  victus: 'HP',
  lenovo: 'Lenovo',
  thinkpad: 'Lenovo',
  legion: 'Lenovo',
  ideapad: 'Lenovo',
  yoga: 'Lenovo',
  loq: 'Lenovo',
  msi: 'MSI',
  aoc: 'AOC',
  gigabyte: 'Gigabyte',
  aorus: 'Gigabyte',
  lg: 'LG',
  samsung: 'Samsung',
  viewsonic: 'ViewSonic',
  amd: 'AMD',
  intel: 'Intel',
  powercolor: 'PowerColor',
  sapphire: 'Sapphire',
  zotac: 'Zotac',
  adata: 'ADATA',
  corsair: 'Corsair',
  crucial: 'Crucial',
  gskill: 'G.Skill',
  'g.skill': 'G.Skill',
  kingston: 'Kingston',
  teamgroup: 'TeamGroup',
  seagate: 'Seagate',
  wd: 'WD',
  'western digital': 'WD',
  asrock: 'ASRock',
  'cooler master': 'Cooler Master',
  nzxt: 'NZXT',
  seasonic: 'Seasonic',
  thermaltake: 'Thermaltake',
  'be quiet': 'be quiet!',
  deepcool: 'Deepcool',
  'fractal design': 'Fractal Design',
  fractal: 'Fractal Design',
  'lian li': 'Lian Li',
  montech: 'Montech',
  phanteks: 'Phanteks',
};

// Model / spec tokens worth passing to the full-text search.
const KEYWORD_PATTERNS = [
  /\brtx ?\d{4}(?: ?ti| ?super)?\b/g,
  /\bgtx ?\d{4}\b/g,
  /\brx ?\d{4}(?: ?xtx| ?xt| ?gre)?\b/g,
  /\b(?:core )?i[3579][ -]?\d{4,5}[a-z]{0,2}\b/g,
  /\bcore ultra [579]\b/g,
  /\bryzen [3579](?: \d{4}[a-z0-9]*)?\b/g,
  /\b\d{1,3} ?(?:gb|tb)\b/g,
  /\b(?:qhd|fhd|uhd|2k)\b/g,
  /\b\d{3} ?hz\b/g,
  /\b(?:am5|lga ?1700|lga ?1851)\b/g,
  /\b80 plus (?:gold|platinum)\b/g,
];

const OUT_OF_SCOPE = [
  'dien thoai',
  'iphone',
  'smartphone',
  'may tinh bang',
  'ipad',
  'tivi',
  'tu lanh',
  'may giat',
  'dieu hoa',
  'dong ho',
  'tai nghe',
  'loa',
  'ban phim',
  'chuot',
  'may in',
  'camera',
];

const MONEY = '(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d+)?)\\s*(trieu|tr|cu|m|k|nghin|ngan|vnd|d)?\\b';

function toVnd(num, unit) {
  const raw = String(num);
  // "30.000.000" / "30,000,000" are thousand separators; "1,5" / "1.5" is a decimal.
  const n = /^\d{1,3}(?:[.,]\d{3})+$/.test(raw)
    ? Number(raw.replace(/[.,]/g, ''))
    : Number(raw.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  if (['trieu', 'tr', 'cu', 'm'].includes(unit)) return Math.round(n * 1e6);
  if (['k', 'nghin', 'ngan'].includes(unit)) return Math.round(n * 1e3);
  if (n >= 100_000) return Math.round(n);
  if (n > 0 && n <= 500) return Math.round(n * 1e6); // "dưới 30" in a budget phrase means 30 triệu
  return null;
}

/** Budget from a folded message: { minPrice, maxPrice } (either may be null). */
export function parseBudget(t) {
  const range = t.match(
    new RegExp(`(?:tu|khoang tu|trong khoang)?\\s*${MONEY}\\s*(?:den|toi|-|~)\\s*${MONEY}`),
  );
  if (range && (range[2] || range[4])) {
    const unit = range[4] || range[2];
    const a = toVnd(range[1], range[2] || unit);
    const b = toVnd(range[3], unit);
    if (a && b) return { minPrice: Math.min(a, b), maxPrice: Math.max(a, b) };
  }
  const rules = [
    {
      kind: 'max',
      rx: `(?:duoi|toi da|khong qua|max|it hon|nho hon|<|<=|re hon|chua toi|khong vuot qua)\\s*${MONEY}`,
    },
    { kind: 'min', rx: `(?:tren|hon|>|>=|toi thieu|it nhat|tu)\\s*${MONEY}` },
    { kind: 'about', rx: `(?:khoang|tam|co|tam gia|ngan sach|budget|gia|co tam|tren duoi)\\s*${MONEY}` },
    { kind: 'about', rx: `${MONEY}` },
  ];
  for (const { kind, rx } of rules) {
    for (const m of t.matchAll(new RegExp(rx, 'g'))) {
      const unit = m[2];
      if (kind === 'about' && rx === MONEY && !unit) continue; // bare numbers ("16", "4060") are not money
      if (unit === 'd' && !/[.,]/.test(m[1]) && Number(m[1]) < 1000) continue;
      const v = toVnd(m[1], unit);
      if (!v || v < 100_000) continue;
      if (kind === 'max') return { minPrice: null, maxPrice: v };
      if (kind === 'min') return { minPrice: v, maxPrice: null };
      return { minPrice: Math.round(v * 0.8), maxPrice: Math.round(v * 1.15) };
    }
  }
  return { minPrice: null, maxPrice: null };
}

function detectCategory(t) {
  let best = null;
  for (const c of CATEGORIES) {
    for (const w of c.words) {
      if (hasPhrase(t, w) && (!best || w.length > best.len)) best = { slug: c.slug, len: w.length };
    }
  }
  if (!best && /\b(?:build|lap|rap|rap may|cau hinh|bo may) ?pc\b|\bpc\b/.test(t)) return 'desktop-pc';
  return best?.slug || null;
}

function detectBrand(t) {
  const keys = Object.keys(BRANDS).sort((a, b) => b.length - a.length);
  const k = keys.find((key) => hasPhrase(t, key));
  return k ? BRANDS[k] : null;
}

function detectKeywords(t) {
  const out = new Set();
  for (const rx of KEYWORD_PATTERNS)
    for (const m of t.matchAll(rx)) {
      const k = m[0].toUpperCase().replace(/\s+/g, ' ');
      out.add(k === '2K' ? 'QHD' : k); // the catalogue writes "QHD 2560×1440", customers say "2K"
    }
  return [...out].slice(0, 3);
}

function detectSort(t) {
  if (
    ['re nhat', 'gia re', 're', 'tiet kiem', 'binh dan', 'sinh vien', 're hon'].some((w) => hasPhrase(t, w))
  )
    return 'price-asc';
  if (
    ['cao cap', 'manh nhat', 'xin nhat', 'tot nhat', 'dinh nhat', 'khung nhat', 'dat nhat', 'cao nhat'].some(
      (w) => hasPhrase(t, w),
    )
  )
    return 'price-desc';
  if (['danh gia cao', 'duoc yeu thich', 'review tot'].some((w) => hasPhrase(t, w))) return 'top-rated';
  if (['ban chay', 'pho bien', 'hot', 'nhieu nguoi mua'].some((w) => hasPhrase(t, w))) return 'best-selling';
  return null;
}

function detectUseCase(t) {
  return USE_CASES.find((u) => u.words.some((w) => hasPhrase(t, w))) || null;
}

function detectSmalltalk(t) {
  if (/^(xin chao|chao|hello|hi|hey|alo|chao ban|chao shop)\b[\s!.]*$/.test(t)) return 'greeting';
  if (/\b(cam on|thanks|thank you|tks)\b/.test(t) && t.length < 40) return 'thanks';
  if (/\b(ban la ai|ban lam duoc gi|giup duoc gi|huong dan|tro giup)\b/.test(t)) return 'help';
  return null;
}

/** Intent of a single user message (no conversation context). */
export function parseMessage(message) {
  const t = fold(message);
  const category = detectCategory(t);
  const useCase = detectUseCase(t);
  const tags = category ? TAGS[category] : [];
  const tag =
    (useCase && useCase.tags.find((x) => tags.includes(x))) ||
    (hasPhrase(t, 'ddr5') && tags.includes('ddr5') ? 'ddr5' : null) ||
    (hasPhrase(t, 'ddr4') && tags.includes('ddr4') ? 'ddr4' : null) ||
    (hasPhrase(t, 'gia re') && tags.includes('gia-re') ? 'gia-re' : null);
  const keywords = detectKeywords(t).filter((k) => !(tag && k.toLowerCase().replace(' ', '') === tag));
  return {
    smalltalk: detectSmalltalk(t),
    outOfScope: !category && OUT_OF_SCOPE.some((w) => hasPhrase(t, w)),
    category,
    useCase: useCase?.label || null,
    tag,
    brand: detectBrand(t),
    keywords,
    sort: detectSort(t),
    ...parseBudget(t),
  };
}

/**
 * Conversation intent: the latest message wins, but missing fields are inherited from
 * earlier user turns ("còn loại rẻ hơn không?" keeps the category being discussed).
 */
export function parseIntent(messages) {
  const users = messages.filter((m) => m.role === 'user').slice(-4);
  const last = parseMessage(users[users.length - 1]?.content || '');
  if (last.smalltalk || last.outOfScope) return last;
  const merged = { ...last };
  for (let i = users.length - 2; i >= 0; i -= 1) {
    const prev = parseMessage(users[i].content);
    if (merged.category && prev.category && prev.category !== merged.category) break; // topic changed
    merged.category ??= prev.category;
    merged.useCase ??= prev.useCase;
    merged.brand ??= prev.brand;
    if (merged.minPrice === null && merged.maxPrice === null) {
      merged.minPrice = prev.minPrice;
      merged.maxPrice = prev.maxPrice;
    }
    if (!merged.keywords.length) merged.keywords = prev.keywords;
    if (!merged.tag && prev.tag && TAGS[merged.category]?.includes(prev.tag)) merged.tag = prev.tag;
  }
  if (!merged.tag && merged.useCase && merged.category) {
    const uc = USE_CASES.find((u) => u.label === merged.useCase);
    merged.tag = uc?.tags.find((x) => TAGS[merged.category].includes(x)) || null;
  }
  return merged;
}

/** True when the intent carries anything the catalogue can be filtered by. */
export const isSearchable = (i) =>
  Boolean(i.category || i.brand || i.keywords.length || i.minPrice || i.maxPrice || i.useCase);
