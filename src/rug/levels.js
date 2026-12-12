// Coordinates in world pixels. Each row is [kind, centerX, centerY, width, height].
const levels = [
  {
    name: ['Liquidity Crisis', 'Crise de liquidez'],
    hint: [
      'Bounce off the floor. Drop the boss.',
      'Faça a moeda quicar no chão e derrube o chefe.',
    ],
    blocks: [
      ['crate', 556, 370, 46, 80],
      ['crate', 672, 370, 46, 80],
      ['sign', 614, 317, 202, 26],
      ['crate', 580, 270, 42, 68],
      ['crate', 648, 270, 42, 68],
      ['roof', 614, 225, 154, 22],
      ['boss', 614, 184, 60, 60],
    ],
  },
  {
    name: ['Pump and Dump', 'Infla e despenca'],
    hint: [
      'Split early to hit both pillars.',
      'Divida no início para atingir as duas colunas.',
    ],
    blocks: [
      ['crate', 505, 268, 36, 62],
      ['crate', 700, 323.5, 36, 173],
      ['shelf', 505, 305, 86, 12],
      ['sign', 602, 224, 258, 26],
      ['crate', 602, 173, 80, 76],
      ['roof', 602, 124, 150, 22],
      ['boss', 602, 83, 60, 60],
    ],
  },
  {
    name: ['The Rug Pull', 'Puxada de tapete'],
    hint: [
      'Aim low. Boost to slide the rug out.',
      'Mire baixo. Acelere para puxar o tapete.',
    ],
    blocks: [
      ['rug', 612, 387, 280, 46],
      ['crate', 568, 324, 48, 80],
      ['crate', 656, 324, 48, 80],
      ['sign', 612, 271, 192, 26],
      ['crate', 612, 214, 58, 88],
      ['roof', 612, 159, 146, 22],
      ['boss', 612, 118, 60, 60],
    ],
  },
];
const names = [
  'Brick',
  'Fizzle',
  'Rocket',
  'Paper Hands',
  'Stable-ish Coin',
  'Audit Coin',
];

// Each auction narrows the clearance by one world unit. The upper shutter
// extends above the camera, preventing a blind shot over the stage.
for (let i = 0; i < 100; i++) {
  const x = 560 + ((i * 47) % 122),
    width = 90 + ((i * 17) % 54),
    h = 70 + ((i * 37) % 52);
  const gap = 155 - i,
    gate = 280 + ((i * 23) % 137),
    center = 220 + ((i * 53) % 109);
  const top = center - gap / 2,
    bottom = center + gap / 2;
  const rug = i % 4 === 2 ? 34 : 0,
    base = 410 - rug,
    deck = base - h;
  const blocks = [
    ['shelf', gate, top / 2 - 200, 16, top + 400],
    ['shelf', gate, (bottom + 410) / 2, 16, 410 - bottom],
  ];
  if (rug) blocks.push(['rug', x, 393, width + 88, 34]);
  for (const side of [-1, 1])
    blocks.push([
      'crate',
      x + (side * width) / 2,
      base - h / 2,
      32 + (i % 13),
      h,
    ]);
  blocks.push(['sign', x, deck - 13, width + 66, 26]);
  const upper = 46 + ((i * 13) % 34);
  if (i % 4 === 1) blocks.push(['crate', x, deck - 26 - upper / 2, 62, upper]);
  else
    for (const side of [-1, 1])
      blocks.push(['crate', x + side * 34, deck - 26 - upper / 2, 36, upper]);
  const roof = deck - 26 - upper;
  blocks.push(
    ['roof', x, roof - 10, 145, 20],
    ['boss', x + ((i % 5) - 2) * 11, roof - 50, 60, 60],
  );
  levels.push({
    blocks,
    gap,
    name: ['Auction ' + (i + 1), 'Leilão ' + (i + 1)],
    hint: [
      'Shoot through the gap. Break a support.',
      'Passe pela abertura e derrube uma coluna.',
    ],
  });
}
