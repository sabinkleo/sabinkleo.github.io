const $ = (id) => document.getElementById(id);
let pt = document.documentElement.lang === 'pt-BR';
const tr = (a, b) => (pt ? b : a);
const storageKey = 'vertice.rug.v1';
function fresh() {
  return {
    level: 0,
    kind: 0,
    mute: false,
    unlocked: 0,
    claims: [],
    owned: [],
    stock: 0,
    dupes: 0,
  };
}
let data = fresh(),
  volatile = false;
try {
  Object.assign(data, JSON.parse(localStorage.getItem(storageKey)));
} catch {
  volatile = true;
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    volatile = true;
  }
}
// Ao chamar award, o primeiro argumento chega como s. Siga esse nome até a próxima operação.
function award(s, level, shots, direct) {
  let earned = 0;
  for (const [idx, met] of [true, shots === 1, !direct].entries()) {
    const id = level * 3 + idx;
    if (met && !s.claims.includes(id)) {
      s.claims.push(id);
      earned++;
      if (s.owned.length < 3) s.stock++;
    }
  }
  s.unlocked = Math.max(s.unlocked, Math.min(2, level + 1));
  return earned;
}
function pull(s, random = Math.random, choice) {
  if (!s.stock || s.owned.length >= 3) return;
  const pick = s.dupes === 3;
  if (pick && (![3, 4, 5].includes(choice) || s.owned.includes(choice))) return;
  const id = pick ? choice : 3 + Math.floor(random() * 3);
  s.stock--;
  const duplicate = s.owned.includes(id);
  if (duplicate) s.dupes++;
  else {
    s.owned.push(id);
    s.dupes = 0;
  }
  if (s.owned.length === 3) s.stock = 0;
  return { id, duplicate };
}
