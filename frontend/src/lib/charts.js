import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { formatPrice } from './format.js';

Chart.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);
Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.color = '#6b675f';
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.boxWidth = 8;

// Categorical palette (colour-blind friendly ordering).
export const PALETTE = [
  '#2457f5',
  '#2f6f5e',
  '#c2410c',
  '#d4a017',
  '#6e4aa3',
  '#b42318',
  '#4a8fa8',
  '#a8547a',
  '#8f8a80',
  '#6b4f1d',
];
export const C = { revenue: '#2457f5', profit: '#2f6f5e', orders: '#d4a017', products: '#6e4aa3' };

export const compactVnd = (v) => {
  const n = Number(v);
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(1).replace('.0', '').replace('.', ',')} tỷ`;
  if (Math.abs(n) >= 1e6) return `${Math.round(n / 1e6)} tr`;
  return new Intl.NumberFormat('vi-VN').format(n);
};

export const moneyAxis = {
  beginAtZero: true,
  ticks: { callback: compactVnd },
  grid: { color: '#efece5' },
  border: { display: false },
};

export const countAxis = {
  beginAtZero: true,
  ticks: { precision: 0 },
  grid: { color: '#efece5' },
  border: { display: false },
};

export const moneyTooltip = {
  callbacks: {
    label: (ctx) => `${ctx.dataset.label}: ${formatPrice(ctx.parsed.y ?? ctx.parsed.x ?? ctx.parsed)}`,
  },
};
