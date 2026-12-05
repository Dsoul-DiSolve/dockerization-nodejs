// The ten product categories the shop sells. Shared by the chat intent parser, the image
// classifier and the Gemini prompts so every path speaks the same category slugs.
export const CATEGORIES = [
  {
    slug: 'laptop',
    name: 'Laptop',
    words: ['laptop', 'may tinh xach tay', 'notebook', 'macbook', 'ultrabook'],
    prompts: [
      'a photo of a laptop computer',
      'an open notebook computer with keyboard and screen',
      'a gaming laptop',
    ],
  },
  {
    slug: 'desktop-pc',
    name: 'PC - Máy bộ',
    words: [
      'may bo',
      'may tinh de ban',
      'pc de ban',
      'desktop',
      'may tinh ban',
      'imac',
      'mini pc',
      'pc dong bo',
      'bo pc',
      'pc gaming',
      'pc choi game',
      'pc van phong',
      'pc do hoa',
      'build pc',
      'lap pc',
      'rap pc',
    ],
    prompts: [
      'a photo of a desktop computer setup',
      'a desktop PC tower next to a monitor, keyboard and mouse',
      'a complete computer workstation on a desk',
    ],
  },
  {
    slug: 'monitor',
    name: 'Màn hình',
    words: ['man hinh', 'monitor', 'display'],
    prompts: [
      'a photo of a computer monitor',
      'a flat LCD display on a stand',
      'a widescreen computer display showing a picture',
    ],
  },
  {
    slug: 'cpu',
    name: 'CPU - Bộ vi xử lý',
    words: ['cpu', 'vi xu ly', 'bo xu ly', 'chip xu ly', 'processor', 'core i', 'core ultra', 'ryzen'],
    prompts: [
      'a photo of a CPU processor',
      'a square computer processor chip with pins',
      'an Intel or AMD processor',
    ],
  },
  {
    slug: 'gpu',
    name: 'Card đồ họa',
    words: ['vga', 'card do hoa', 'card man hinh', 'gpu', 'rtx', 'gtx', 'radeon', 'card roi'],
    prompts: [
      'a photo of a graphics card',
      'a video card with cooling fans',
      'an NVIDIA or AMD GPU expansion card',
    ],
  },
  {
    slug: 'ram',
    name: 'RAM',
    words: ['ram', 'bo nho trong', 'ddr4', 'ddr5'],
    prompts: [
      'a photo of RAM memory',
      'a long thin memory module stick with chips',
      'DDR4 or DDR5 RAM sticks',
    ],
  },
  {
    slug: 'storage',
    name: 'Ổ cứng SSD/HDD',
    words: ['o cung', 'ssd', 'hdd', 'nvme', 'm.2', 'luu tru', 'o luu tru'],
    prompts: ['a photo of an SSD', 'a solid state drive or hard disk drive', 'an M.2 NVMe storage drive'],
  },
  {
    slug: 'mainboard',
    name: 'Mainboard',
    words: ['mainboard', 'bo mach chu', 'motherboard', 'main may', 'bo mach'],
    prompts: [
      'a photo of a motherboard',
      'a computer mainboard with slots and sockets',
      'a printed circuit board with CPU socket and RAM slots',
    ],
  },
  {
    slug: 'psu',
    name: 'Nguồn máy tính',
    words: ['nguon', 'psu', 'bo nguon', 'power supply'],
    prompts: [
      'a photo of a computer power supply',
      'a PSU box with a fan grille and many power cables',
      'an ATX power supply unit',
    ],
  },
  {
    slug: 'pc-case',
    name: 'Vỏ case',
    words: ['vo case', 'case may', 'thung may', 'vo may', 'case pc', 'chassis'],
    prompts: [
      'a photo of a computer case',
      'an empty PC chassis with tempered glass side panel',
      'a computer tower case with no monitor',
    ],
  },
];

export const SLUGS = CATEGORIES.map((c) => c.slug);
export const categoryName = (slug) => CATEGORIES.find((c) => c.slug === slug)?.name || slug;
