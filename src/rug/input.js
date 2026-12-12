let sim,
  flying,
  result,
  drag,
  dx,
  dy,
  count,
  kind,
  sparks = [],
  audio,
  finish;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function unlock() {
  if (!data.mute && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
}
function beep(hz) {
  if (!audio || data.mute) return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(hz * 0.4, t + 0.1);
  v.gain.value = 0.055;
  v.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(t + 0.12);
}
let pauseMs = 0,
  bigHit = false,
  lastCrack = -100;
function impact(p, s, strike, other) {
  if (!strike && sim.age - lastCrack < 9) return;
  if (!strike) lastCrack = sim.age;
  beep(strike ? 660 + s * 18 : 135);
  if (reduce.matches) return;
  if (!bigHit && strike && other !== 'floor' && s > 8) {
    pauseMs = 42;
    bigHit = true;
  }
  const n = strike ? 7 : 13;
  for (let i = 0; i < n && sparks.length < 55; i++) {
    sparks.push({
      ...p,
      vx: (i - n / 2) * (strike ? 2 : 0.7),
      vy: -2 - (i % 5),
      life: strike ? 17 : 37,
      color: strike ? red : i % 2 ? kraft : mint,
    });
  }
}
let earned = 0;
function equip(id) {
  data.kind = id;
  save();
  reset();
}
function go(level) {
  data.level = level;
  equip(level < 3 ? level : 0);
}
$('levels').onclick = (e) => {
  if (e.target.dataset.level) go(+e.target.dataset.level);
};
$('auctions').onchange = (e) => {
  if (e.target.value) go(Number(e.target.value));
};
$('kit').onchange = (e) => {
  equip(+e.target.value);
  c.focus();
};
$('next').onclick = () => go(data.level + 1);
function reset() {
  kind = data.kind;
  sim = world(data.level, impact);
  count = 0;
  flying = false;
  result = '';
  drag = null;
  dx = [96, 112, 124][data.level] ?? 84;
  dy = [0, 16, -12][data.level] ?? 0;
  earned = 0;
  sparks = [];
  finish = 0;
  ui();
  draw();
}
function ui() {
  const l = levels[data.level];
  document.querySelector('header b').textContent =
    'RUG PULL / ' + String(data.level + 1).padStart(2, '0') + ' · 103';
  $('title').textContent = l.name[+pt];
  $('levels').innerHTML = levels
    .slice(0, 3)
    .map(
      (_, i) =>
        '<button ' +
        (i > data.unlocked ? 'disabled' : '') +
        ' class="' +
        (data.level === i ? 'on' : '') +
        '" data-level="' +
        i +
        '">0' +
        (i + 1) +
        '</button>',
    )
    .join(' ');
  // Keep the three starter unlocks separate from collectible coins.
  const auctions = $('auctions');
  auctions.hidden = !data.claims.includes(6);
  if (!auctions.hidden) {
    auctions.innerHTML =
      '<option value="">' +
      tr('Auctions', 'Leilões') +
      '</option>' +
      levels
        .slice(3)
        .map(
          (entry, j) =>
            '<option value="' +
            (j + 3) +
            '" ' +
            (data.claims.includes((j + 2) * 3) ? '' : 'disabled') +
            '>' +
            entry.name[+pt] +
            '</option>',
        )
        .join('');
    auctions.value = data.level >= 3 ? String(data.level) : '';
  }
  $('msg').textContent =
    result === 'win'
      ? tr('Boss down!', 'Chefe no chão!')
      : result
        ? tr('Out of shots', 'Acabaram os tiros')
        : flying
          ? tr('In flight', 'Em voo')
          : tr('Drag left and release', 'Arraste para a esquerda e solte');
  $('hint').textContent = l.hint[+pt];
  $('shots').textContent = 3 - count + ' / 3 ' + tr('SHOTS', 'TIROS');
  $('retry').textContent = '↻ ' + tr('Retry', 'Reiniciar');
  const active = [1, 2, 3].includes(kind);
  $('act').textContent =
    flying && active
      ? sim.used
        ? '✓'
        : [
            null,
            tr('Split', 'Dividir'),
            tr('Boost', 'Acelerar'),
            tr('Decoy', 'Isca'),
          ][kind]
      : tr('Launch', 'Lançar');
  $('next').hidden = result !== 'win' || data.level === levels.length - 1;
  $('next').textContent = tr('Next →', 'Avançar →');
  $('bank').hidden = !data.claims.length;
  $('bank').textContent =
    tr('The Mint', 'Casa da Moeda') +
    ' · ◉ ' +
    data.stock +
    (earned ? '  (+' + earned + ')' : '');
  $('challenge').textContent = [
    tr('Clear', 'Vitória'),
    tr('One shot', 'Um tiro'),
    tr('No boss contact', 'Sem tocar no chefe'),
  ]
    .map(
      (text, i) =>
        (data.claims.includes(data.level * 3 + i) ? '✓ ' : '○ ') + text,
    )
    .join('  ·  ');
  if (volatile)
    $('challenge').textContent += tr(
      ' · Saving unavailable',
      ' · Não foi possível salvar',
    );
  if (result === 'win' && earned) $('msg').textContent += ' +' + earned + ' ◉';
  $('loot').textContent = [
    tr('Heavy impact', 'Impacto pesado'),
    tr('Tap in flight to split', 'Toque em voo para dividir'),
    tr('Tap in flight to boost', 'Toque em voo para acelerar'),
    tr('Tap to drop a decoy', 'Toque para soltar uma isca'),
    tr('Sticks on contact', 'Gruda no primeiro impacto'),
    tr('Records a trail', 'Deixa um rastro'),
  ][kind];
  $('kit').disabled = flying;
  $('act').disabled = !!result || (flying && (!active || sim.used));
  $('lang').textContent = pt ? 'EN' : 'PT';
  $('mute').textContent = data.mute
    ? tr('Unmute', 'Ativar som')
    : tr('Mute', 'Silenciar');
  $('kit').innerHTML = names
    .map((name, i) =>
      i <= data.unlocked || data.owned.includes(i)
        ? '<option value="' +
          i +
          '" ' +
          (i === kind ? 'selected' : '') +
          '>' +
          name +
          '</option>'
        : '',
    )
    .join('');
  $('guide').textContent = tr(
    'Drag anywhere on the field. Arrows aim · Space fires / activates · R retries.',
    'Arraste no campo. Setas para mirar · Espaço para lançar ou ativar · R para reiniciar.',
  );
}
function action() {
  unlock();
  if (result) return;
  if (flying) {
    sim.trigger();
    ui();
    return;
  }
  pauseMs = 0;
  bigHit = false;
  lastCrack = -100;
  sim.fire(dx, dy, kind);
  count++;
  flying = true;
  beep(510);
  ui();
}
function defaultAim() {
  aim([96, 112, 124][data.level] ?? 84, [0, 16, -12][data.level] ?? 0);
}
function aim(a, b) {
  const scale = Math.min(1, 135 / Math.hypot(a, b));
  dx = Math.round(Math.max(0, a) * scale);
  dy = Math.round(Math.min(100, Math.max(-62, b * scale)));
  draw();
}
c.onpointerdown = (e) => {
  if (drag || result || !e.isPrimary || e.button !== 0) return;
  if (flying) return action();
  c.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  move(e);
};
function move(e) {
  if (drag?.id === e.pointerId)
    aim(
      ((drag.x - e.clientX) * 800) / c.clientWidth,
      ((e.clientY - drag.y) * 800) / c.clientWidth,
    );
}
c.onpointermove = move;
c.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  move(e);
  drag = null;
  if (dx >= 14) action();
  else defaultAim();
};
c.onpointercancel = c.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) {
    drag = null;
    defaultAim();
  }
};
$('act').onclick = action;
$('retry').onclick = reset;
$('lang').onclick = () => {
  pt = !pt;
  document.documentElement.lang = pt ? 'pt-BR' : 'en';
  ui();
  draw();
};
$('mute').onclick = () => {
  data.mute = !data.mute;
  save();
  ui();
};
window.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey) return;
  if (e.code === 'KeyR') reset();
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) action();
  }
  if (e.key.startsWith('Arrow') && !flying && !result) {
    e.preventDefault();
    aim(
      dx + (e.key === 'ArrowLeft' ? 4 : e.key === 'ArrowRight' ? -4 : 0),
      dy + (e.key === 'ArrowUp' ? 4 : e.key === 'ArrowDown' ? -4 : 0),
    );
  }
};
let last = 0,
  acc = 0;
function frame(now) {
  if (flying && pauseMs > 0) {
    pauseMs -= now - last;
    requestAnimationFrame(frame);
    last = now;
    return;
  }
  acc +=
    Math.min(65, now - last) *
    (flying && [1, 2, 3].includes(kind) && !sim.used && sim.age < 46
      ? 0.36
      : 1);
  last = now;
  if (flying && !dialog.open) {
    while (acc >= stepMs) {
      sim.tick();
      acc -= stepMs;
      for (const p of sparks) {
        p.x += p.vx * 0.5;
        p.y += p.vy * 0.5;
        p.vy += 0.23;
        p.life--;
      }
      sparks = sparks.filter((p) => p.life > 0);
      if (pauseMs > 0) break;
      if (sim.won && !finish) finish = sim.age + 105;
      if (finish ? sim.age >= finish : sim.age >= 360) {
        flying = false;
        result = sim.won ? 'win' : count === 3 ? 'loss' : '';
        if (sim.won) {
          const n = award(
            data,
            data.level,
            count,
            sim.hits.some((h) => h[1] === 'boss'),
          );
          earned = data.owned.length === 3 ? 0 : n;
          save();
          beep(770);
        }
        ui();
        break;
      }
    }
    draw();
  } else acc = 0;
  requestAnimationFrame(frame);
}
onresize = draw;
reset();
requestAnimationFrame(frame);
