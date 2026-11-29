// Generates plain placeholder product images (coloured box with its size written in the middle,
// e.g. "200 × 200"). Image 1 (thumbnail/cover) is grey, image 2 light green, image 3 light blue. Size is configurable with PLACEHOLDER_SIZE="WIDTHxHEIGHT" (default 200x200).

const DEFAULT_W = 200;
const DEFAULT_H = 200;

function parseSize(value) {
  const m = /^\s*(\d{1,4})\s*[x×]\s*(\d{1,4})\s*$/i.exec(value || '');
  if (!m) return { w: DEFAULT_W, h: DEFAULT_H };
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? { w, h } : { w: DEFAULT_W, h: DEFAULT_H };
}

export const PLACEHOLDER = parseSize(process.env.PLACEHOLDER_SIZE);

// [background, text] per gallery slot.
const TONES = [
  ['#cccccc', '#969696'], // grey
  ['#cdeccf', '#6fa874'], // light green
  ['#cfe2f7', '#6b93c2'], // light blue
];

export function placeholderSvg({ w, h } = PLACEHOLDER, [bg, fg] = TONES[0]) {
  const fontSize = Math.max(10, Math.round(Math.min(w, h) / 8));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bg}"/>
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="${fontSize}" font-weight="600" fill="${fg}">${w} × ${h}</text>
</svg>`;
}

// Every product keeps 3 image slots (gallery): grey, light green, light blue.
export function productImages() {
  return TONES.map((tone) => placeholderSvg(PLACEHOLDER, tone));
}
