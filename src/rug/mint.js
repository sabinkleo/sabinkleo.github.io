const dialog = $('mint'),
  machine = $('machine');
let ticket, timer;
function inventory() {
  const complete = !timer && data.owned.length === 3,
    choose = !timer && data.dupes === 3;
  $('mintTitle').textContent = tr('The Mint', 'A Casa da Moeda');
  $('odds').textContent = complete
    ? tr('Collection complete', 'Coleção completa')
    : choose
      ? tr(
          'Choose your next coin. No roll.',
          'Escolha a próxima moeda. Sem sorteio.',
        )
      : tr(
          'Each capsule · ⅓ Paper Hands, ⅓ Stable-ish Coin, ⅓ Audit Coin. ',
          'Por cápsula · ⅓ Paper Hands, ⅓ Stable-ish Coin, ⅓ Audit Coin. ',
        ) +
        (!data.owned.length
          ? tr('First unlock guaranteed. ', 'Primeira moeda garantida. ')
          : '') +
        tr('Duplicates until a free choice: ', 'Repetidas para escolher: ') +
        data.dupes +
        '/3';
  $('stock').textContent = '◉ ' + data.stock;
  $('open').hidden = choose || !data.stock || !!timer;
  $('open').textContent = tr('Open capsule', 'Abrir cápsula');
  $('later').textContent = timer
    ? tr('Skip', 'Pular')
    : tr('Back to game', 'Voltar ao jogo');
  $('choices').innerHTML = '';
  if (timer) return;
  for (const id of [3, 4, 5]) {
    const b = document.createElement('button');
    b.textContent = (data.owned.includes(id) ? '✓ ' : '') + names[id];
    b.disabled =
      !!timer || (!data.owned.includes(id) && !(choose && data.stock));
    b.onclick = () => {
      if (data.owned.includes(id)) {
        equip(id);
        dialog.close();
      } else openCapsule(id);
    };
    $('choices').append(b);
  }
}
function reveal() {
  clearTimeout(timer);
  timer = null;
  machine.className = 'done';
  const prize = $('prize');
  prize.hidden = false;
  g = prize.getContext('2d');
  g.clearRect(0, 0, 100, 100);
  at(50, 50, 0, () => coin(ticket.id, 42));
  g = c.getContext('2d');
  $('out').textContent =
    names[ticket.id] +
    (ticket.duplicate
      ? tr(' · Duplicate', ' · Repetida')
      : tr(' · Unlocked!', ' · Liberada!'));
  beep(850);
  inventory();
  ui();
}
function openCapsule(choice) {
  if (timer) return;
  ticket = pull(data, Math.random, choice);
  // O ! inverte o teste de ticket. Se o valor for falso, vazio ou ausente, o return encerra a função.
  if (!ticket) return;
  save();
  ui();
  unlock();
  beep(205);
  $('out').textContent = '…';
  $('prize').hidden = true;
  machine.className = '';
  void machine.offsetWidth;
  machine.className = 'rolling';
  if (reduce.matches) return reveal();
  timer = setTimeout(reveal, 1450);
  inventory();
}
$('bank').onclick = () => {
  $('prize').hidden = true;
  machine.className = '';
  $('out').textContent = '';
  inventory();
  dialog.showModal();
};
$('open').onclick = () => openCapsule();
$('later').onclick = () => (timer ? reveal() : dialog.close());
dialog.onclose = () => {
  if (timer) reveal();
};
