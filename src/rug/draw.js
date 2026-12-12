const c = $('board');
let g = c.getContext('2d');
const ink = '#211d18',
  gold = '#ffbf21',
  mint = '#497960';
function rect(x, y, w, h, color, r = 0, line = 0) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  paint(color, line);
}
function paint(color, line) {
  g.fillStyle = color;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = ink;
    g.stroke();
  }
}
function dot(x, y, r, color, line = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  paint(color, line);
}
function line(x, y, X, Y, width = 3, color = ink) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(X, Y);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}
function label(s, x, y, size, color = ink) {
  g.fillStyle = color;
  g.textAlign = 'center';
  g.font = 'bold ' + size + 'px monospace';
  g.fillText(s, x, y);
}
function at(x, y, a, fn) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  fn();
  g.restore();
}
const paper = '#fff0ce',
  red = '#dc412e',
  kraft = '#c68c56';
function cut(points, color, stroke = 0) {
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  paint(color, stroke);
}
function coin(k, r) {
  g.save();
  g.scale(r / 20, r / 20);
  dot(0, 0, 20, gold, 3);
  dot(0, 0, 15, '#ffda58', 2);
  line(-13, -10, -6, -15, 3, paper);
  // Original engravings inspired by Bitcoin, Ethereum and Solana.
  if (k === 0) {
    g.rotate(0.22);
    for (let x of [-4, 2]) line(x, -12, x, 12, 2);
    label('B', 0, 8, 22);
  } else if (k === 1) {
    cut([0, -13, -8, 0, 0, 4, 8, 0], ink);
    cut([-8, 3, 0, 7, 8, 3, 0, 13], ink);
    line(0, -9, 0, 2, 1, kraft);
  } else if (k === 2) {
    for (let y of [-9, -2, 5]) cut([-10, y + 4, -6, y, 10, y, 6, y + 4], ink);
  } else label(['', '', '', 'P', '=', 'A'][k], 0, 7, 21);
  g.restore();
}
// Static paper fibres, independent of the reward RNG.
const grain = document.createElement('canvas');
grain.width = grain.height = 180;
const grainCtx = grain.getContext('2d');
let seed = 23;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
for (let i = 0; i < 9300; i++) {
  grainCtx.fillStyle = i % 2 ? '#45270714' : '#fffdea24';
  grainCtx.fillRect(rand() * 180, rand() * 180, 1 + rand() * 2, 1);
}
const texture = g.createPattern(grain, 'repeat');
function sky() {
  rect(0, -60, 800, 560, '#fae7c7');
  const tint = '#e6cfad';
  rect(-10, 22, 181, 167, '#fff3d8', 0);
  for (let x of [69, 169]) line(x, 17, x, 190, 10, tint);
  for (let y of [19, 103, 190]) line(0, y, 182, y, 10, tint);
  cut([24, 186, 18, 157, 53, 157, 47, 186], tint);
  for (let i = -1; i <= 1; i++)
    at(36, 159, i * 0.9, () => rect(-7, -37, 14, 38, tint, 7));
  rect(667, 91, 140, 10, tint);
  for (let x of [683, 723, 770]) {
    rect(x, 48 + (x % 19), 29, 43 - (x % 19), tint, 6);
    rect(x + 3, 40 + (x % 19), 23, 6, tint);
  }
  rect(0, 388, 800, 105, '#ddb384');
  rect(0, 410, 800, 82, '#99633e');
  rect(0, 410, 800, 15, kraft, 0, 3);
  for (let x = 0; x < 800; x += 18) cut([x, 414, x + 8, 422, x + 16, 414], ink);
}
function block(b) {
  const { w, h, label: k } = b,
    x = -w / 2,
    y = -h / 2;
  cut(
    [x, y, -x, y, -x + 16, y + 14, -x + 16, -y + 14, x + 16, -y + 14, x, -y],
    '#48261836',
  );
  if (k === 'boss') {
    rect(x, y, w, h, red, 2, 4);
    rect(-25, -13, 22, 14, ink, 5);
    rect(2, -13, 22, 14, ink, 5);
    line(-6, -10, 5, -10);
    for (let i of [-15, 12]) {
      line(i - 5, -4, i, -10, 2, paper);
      line(i - 7, -22, i + 6, -18, 4);
    }
    line(-11, 8, 9, 6, 3);
    line(9, 6, 13, 3);
    cut([-29, 29, -29, 14, -14, 14, 0, 27, 14, 14, 29, 14, 29, 29], ink);
    if (!flying && !result) cut([-13, -57, 13, -57, 0, -39], red, 3);
    return;
  }
  rect(x, y, w, h, k === 'crate' ? mint : k === 'rug' ? red : ink, 1, 3);
  if (k === 'shelf' && h > w) {
    for (let j = y + 6; j < -y - 6; j += 15)
      line(-6, j + 5, 6, j - 2, 5, kraft);
  }
  if (k === 'crate') {
    rect(x + 4, y + 4, w - 12, h - 10, '#588969');
    for (let z of [y + 2, -y - 9]) rect(x + 1, z, w - 2, 7, kraft, 0, 1);
    for (let j = x + 8; j < -x - 6; j += 10)
      line(j, y + 15, j, -y - 15, 2, mint);
  } else if (k === 'roof') {
    for (let i = 0; i < 10; i++)
      rect(x + (i * w) / 10, y + 2, w / 10, h - 4, i % 2 ? paper : mint, 2);
  } else if (k !== 'shelf')
    label(
      k === 'rug' ? '<<< RUG >>>' : tr('↗ EXCHANGE ↗', '↗ BOLSA ↗'),
      0,
      7,
      20,
      paper,
    );
}
function path() {
  // Same integrator, air drag and floor contact. Stop at the first moving obstacle.
  const ghost = world(data.level, () => {});
  ghost.fire(dx, dy, kind);
  for (let n = 1; n <= 120; n++) {
    ghost.tick();
    if (ghost.hits.some((h) => h[1] !== 'floor')) break;
    const { x, y } = ghost.main.position;
    if (n % 3 === 0 && x > 181) dot(x, y, 4, ink);
    if (ghost.hits.length === 1 && ghost.hits[0][0] === n - 1) {
      for (let i = -1; i <= 1; i++)
        line(x + 6 * i, y - 7, x + 12 * i, y - 16, 3);
    }
    if (x > 800) break;
  }
}
function launcher() {
  const pull = drag ? 148 - dx : 148,
    height = drag ? 315 + dy : 315;
  const kick =
    flying && !reduce.matches
      ? 12 * Math.sin(Math.min(1, sim.age / 16) * Math.PI)
      : 0;
  for (const [width, color] of [
    [24, ink],
    [16, kraft],
  ]) {
    line(148, 404, 148, 351, width, color);
    for (let x of [119, 177]) line(148, 355, x + kick, 302, width, color);
  }
  for (let side of [-1, 1]) {
    at(148 + side * 26 + kick, 310, side * 0.46, () => {
      rect(-13, -7, 26, 15, paper, 2, 3);
      line(-11, 1, 11, -1, 2, kraft);
    });
  }
  line(144, 361, 144, 389, 2, '#8c5736');
  rect(106, 394, 84, 15, mint, 2, 3);
  if (flying || result) return;
  path();
  for (let x of [119, 177]) line(x, 310, pull, height, 6);
  if (!drag) {
    label(tr('PULL', 'PUXE'), 67, 272, 25);
    line(28, 288, 101, 288, 6);
    cut([17, 288, 39, 276, 39, 300], ink);
  } else {
    label(
      Math.min(100, Math.round(Math.hypot(dx, dy) / 1.35)) +
        '%  ' +
        Math.round((Math.atan2(dy, dx) * 180) / Math.PI) +
        '°',
      164,
      242,
      24,
    );
  }
  at(Math.max(23, pull), height, 0, () => coin(kind, 22));
}
function draw() {
  const tall = innerWidth <= 520;
  if (c.height !== (tall ? 1100 : 900)) c.height = tall ? 1100 : 900;
  g.setTransform(2, 0, 0, 2, 0, tall ? 120 : 0);
  sky();
  for (const b of sim.blocks)
    at(b.position.x, b.position.y, b.angle, () => block(b));
  launcher();
  for (const p of sim.trail) dot(p.x, p.y, 3, mint);
  for (const b of sim.balls)
    at(b.position.x, b.position.y, b.angle, () => coin(b.kind, b.circleRadius));
  rect(0, -60, 800, 560, texture);
  for (const p of sparks)
    at(p.x, p.y, p.life * 0.25, () => rect(-4, -2, 8, 4, p.color));
}
