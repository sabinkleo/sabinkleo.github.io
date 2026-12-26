const c = $('board');
let g = c.getContext('2d');
const ink = '#29183e',
  purple = '#7036cf',
  gold = '#ffcb43',
  mint = '#64ebbd',
  white = '#fff';
// Ao chamar rect, o primeiro argumento chega como x. Siga esse nome até a próxima operação.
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
function face() {
  rect(-30, -30, 60, 60, mint, 10, 4);
  rect(-29, -13, 25, 17, ink, 6);
  rect(1, -13, 25, 17, ink, 6);
  line(-4, -9, 4, -9);
  line(-23, -2, -16, -10, 3, white);
  line(7, -2, 14, -10, 3, white);
  line(-9, 13, 6, 10, 4);
  line(6, 10, 10, 6);
  rect(-18, -38, 36, 10, purple, 3, 3);
  rect(-11, -49, 23, 14, purple, 3, 3);
  label('!', 1, -37, 12, white);
  rect(-5, 22, 10, 8, ink);
}
function coin(k, r) {
  const hue = [gold, '#ff86ae', '#ff744a', white, mint, '#bd96ff'][k];
  g.save();
  g.scale(r / 20, r / 20);
  dot(0, 0, 21, hue, 3);
  dot(0, 0, 16, hue, 1.5);
  line(-14, -11, -6, -16, 3, white);
  if (k === 0) {
    rect(-11, -6, 22, 13, '#ff7949', 1, 2);
    line(-11, 0, 11, 0, 2);
    line(0, -6, 0, 0, 2);
    line(-5, 0, -5, 6, 2);
    line(5, 0, 5, 6, 2);
  } else label(['', '✹', '➤', 'P', '≈', '◎'][k], 0, 7, 21);
  g.restore();
}
function sky() {
  rect(0, -110, 800, 690, '#e6dbff');
  dot(417, 165, 92, '#fff4c8');
  for (const [x, y] of [
    [25, 145],
    [254, 92],
    [470, 202],
    [705, 93],
    [130, 235],
  ]) {
    for (let i = 0; i < 4; i++) dot(x + i * 24, y, [18, 32, 23, 14][i], white);
    rect(x - 18, y, 104, 22, white, 10);
  }
  for (let i = 0; i < 24; i++) {
    let x = i * 37,
      y = 245 + ((i * 73) % 110);
    rect(x, y, 56, 180, '#cec0ef');
    line(x + 15, y, x + 15, y - 18, 3, '#cec0ef');
    for (let j = 0; j < 5; j++) rect(x + 7, y + 9 + j * 17, 24, 6, '#ede6fc');
  }
  for (let i = 0; i < 18; i++)
    rect(i * 47, 332 + ((i * 29) % 50), 46, 90, '#bba6e5');
  rect(0, 410, 800, 160, ink);
  rect(0, 414, 800, 8, '#9863e9');
  for (let i = 0; i < 36; i++)
    line(i * 24, 431, i * 24 + 10, 442, 6, '#634b85');
}
function draw() {
  const tall = innerWidth <= 520;
  if (c.height !== (tall ? 1100 : 900)) c.height = tall ? 1100 : 900;
  g.setTransform(2, 0, 0, 2, 0, tall ? 120 : 0);
  sky();
  for (const b of sim.blocks)
    at(b.position.x, b.position.y, b.angle, () => {
      const { w, h, label: k } = b;
      if (k === 'boss') return face();
      if (k === 'shelf') return rect(-w / 2, -h / 2, w, h, ink, 2);
      rect(
        -w / 2,
        -h / 2,
        w,
        h,
        k === 'crate' ? '#ffbc73' : k === 'roof' ? '#ff8057' : purple,
        3,
        3,
      );
      if (k === 'crate') {
        rect(-6, -h / 2 + 2, 12, 14, '#ffebba');
        line(-w / 2 + 3, h / 2 - 5, w / 2 - 3, h / 2 - 5, 5, '#d37b45');
        label('↑↑', 0, 6, 19);
        rect(-w / 2 + 5, h / 2 - 20, 13, 9, white);
      } else
        label(
          k === 'sign' ? '✦ EXCHANGE ✦' : k === 'roof' ? 'AAA+' : '≪  RUG  ≫',
          0,
          6,
          17,
          white,
        );
    });
  if (!flying && !result) {
    const x = drag ? 148 - dx : 148,
      y = drag ? 315 + dy : 315;
    for (let t = 3; t < 23; t += 2.5)
      dot(
        148 + dx * 0.15 * t,
        315 - dy * 0.15 * t + 0.139 * t * t,
        5 - t / 7,
        ink,
      );
    if (!drag) {
      label(tr('PULL', 'PUXE') + ' ←', 85, 268, 22);
      line(55, 279, 124, 279, 2);
    }
    line(131, 318, x, y, 8);
    at(x, y, 0, () => coin(kind, 22));
  }
  line(148, 410, 148, 348, 22);
  line(148, 350, 129, 310, 17);
  line(148, 350, 168, 310, 17);
  line(148, 408, 148, 350, 13, purple);
  line(148, 350, 129, 310, 10, purple);
  line(148, 350, 168, 310, 10, purple);
  rect(112, 393, 72, 16, purple, 4, 3);
  if (!flying && !result)
    line(168, 314, drag ? 148 - dx + 14 : 164, drag ? 315 + dy : 315, 6);
  for (const p of sim.trail) dot(p.x, p.y, 3, purple);
  for (const b of sim.balls)
    at(b.position.x, b.position.y, b.angle, () => coin(b.kind, b.circleRadius));
  // O for…of percorre os valores de sparks. Em cada volta, p representa um deles.
  for (const p of sparks) dot(p.x, p.y, 3, gold);
}
