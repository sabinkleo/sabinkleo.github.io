import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const fs = require('fs'),
  Matter = require(process.cwd() + '/src/rug/matter.cjs');
const { levels, world } = Function(
  'Matter',
  ['levels', 'physics']
    .map((k) => fs.readFileSync('src/rug/' + k + '.js', 'utf8'))
    .join('\n') + ';return {levels,world}',
)(Matter);
const shots = [
  [64, 39],
  [120, 40],
  [120, 2],
  [120, 37],
  [120, 7],
  [120, 36],
  [120, 2],
  [120, 47],
  [120, 8],
  [120, 42],
  [120, 12],
  [120, 36],
  [120, 10],
  [120, 50],
  [120, 14],
  [120, 48],
  [120, 17],
  [120, 41],
  [120, 19],
  [120, 45],
  [120, 20],
  [120, 49],
  [120, 22],
  [120, 45],
  [120, 22],
  [120, 51],
  [120, 26],
  [120, 42],
  [120, 26],
  [120, 45],
  [120, 34],
  [104, 46],
  [120, 32],
  [120, 47],
  [120, 31],
  [120, 49],
  [120, 42],
  [120, -1],
  [120, 38],
  [120, 5],
  [120, 36],
  [120, 10],
  [120, 49],
  [120, 5],
  [120, 43],
  [120, 10],
  [120, 40],
  [120, 14],
  [120, 41],
  [120, 12],
  [120, 45],
  [120, 15],
  [120, 41],
  [120, 18],
  [120, 56],
  [120, 19],
  [120, 51],
  [120, 21],
  [120, 50],
  [120, 23],
  [120, 56],
  [120, 25],
  [120, 52],
  [120, 26],
  [120, 46],
  [120, 27],
  [116, 61],
  [120, 32],
  [80, 48],
  [120, 31],
  [120, 59],
  [120, 31],
  [76, 53],
  [120, 38],
  [120, 2],
  [120, 36],
  [120, 8],
  [120, 35],
  [120, 2],
  [120, 40],
  [120, 8],
  [120, 41],
  [120, 12],
  [120, 39],
  [120, 10],
  [120, 47],
  [120, 14],
  [120, 46],
  [120, 17],
  [120, 39],
  [120, 17],
  [120, 57],
  [120, 19],
  [112, 45],
  [120, 21],
  [120, 47],
  [120, 25],
  [64, 49],
  [120, 25],
  [92, 48],
];
assert.equal(levels.length, 103);
for (let i = 3; i < levels.length; i++) {
  const [dx, dy] = shots[i - 3];
  assert(Math.hypot(dx, dy) <= 135);
  const level = levels[i];
  if (i > 3) assert(level.gap < levels[i - 1].gap);
  for (const [k, x, y, w, h] of level.blocks)
    if (k !== 'shelf') assert(x >= w / 2 && x + w / 2 <= 800 && y >= h / 2);
  for (const idle of [true, false]) {
    const sim = world(i, () => {});
    sim.fire(idle ? 0 : dx, idle ? 0 : dy, 0);
    for (let n = 0; n < 360 && !sim.won; n++) sim.tick();
    assert.equal(sim.won, !idle, 'level ' + (i + 1));
    assert(!sim.hits.some((h) => h[1] === 'boss'));
  }
}
console.log('PASS 100 stable auctions, shrinking gaps and indirect wins');
