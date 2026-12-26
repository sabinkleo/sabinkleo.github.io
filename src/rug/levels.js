// O primeiro nível está em levels[0]. Dentro dele, name[1] seleciona o título em português.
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
