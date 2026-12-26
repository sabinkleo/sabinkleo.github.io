import { center, snap, valid } from "./model.mjs";
const $ = (s) => document.querySelector("#draft " + s);
const svg = $("svg"),
  status = $("output"),
  fields = [...$("form").querySelectorAll("input")];
let doc = { version: 1, plate: null, hole: null },
  mode = "plate",
  z = 2,
  ox = 0,
  oy = 0;
// history começa sem itens. Procure um push para descobrir como a lista cresce.
const history = [];
const fmt = (n) => +n.toFixed(5);
const screen = ({ x, y }) => [ox + x * z, oy - y * z];
const world = ([x, y]) => ({ x: (x - ox) / z, y: (oy - y) / z });
function fit() {
  const p = doc.plate || { x: 0, y: 0, w: 100, h: 50 },
    c = center(p);
  z = Math.max(
    0.0001,
    Math.min((svg.clientWidth - 72) / p.w, (svg.clientHeight - 70) / p.h),
  );
  ox = svg.clientWidth / 2 - c.x * z;
  oy = svg.clientHeight / 2 + c.y * z;
  render();
}
function values() {
  const [x, y, w, h] = fields.map((f) =>
    f.value.trim() ? Number(f.value.replace(",", ".")) : NaN,
  );
  return mode === "plate" ? { x, y, w, h } : { x, y, d: w };
}
function fill({ x, y, w, h, d }) {
  [x, y, mode === "hole" ? d : w, h ?? 0].forEach(
    (v, i) => (fields[i].value = v),
  );
  render();
}
// Ao chamar select, o primeiro argumento chega como tool. Siga esse nome até a próxima operação.
function select(tool) {
  mode = tool;
  const hole = mode === "hole";
  $("#hole").disabled = !doc.plate;
  $("#undo").disabled = !history.length;
  $("#rect").setAttribute("aria-pressed", String(!hole));
  $("#hole").setAttribute("aria-pressed", String(hole));
  fields[3].parentElement.hidden = fields[3].disabled = hole;
  $("label span").textContent = hole ? "Ø mm" : "Width";
  fill(
    hole
      ? doc.hole || { ...center(doc.plate), d: 20 }
      : doc.plate || { x: 0, y: 0, w: 100, h: 50 },
  );
}
function render() {
  const step = 10 ** Math.ceil(Math.log10(15 / z)),
    s = step * z;
  let out = `<defs><pattern id="grid" x="${ox}" y="${oy}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#c9bcdb"/></pattern></defs><rect width="100%" height="100%" fill="url(#grid)"/>`;
  const p = doc.plate,
    h = doc.hole,
    v = values();
  status.textContent =
    mode === "plate"
      ? "Tap lower left or enter values"
      : "Tap center or enter values";
  $("#scale").textContent = step + " mm grid";
  if (p) {
    const [x, y] = screen(p),
      w = p.w * z,
      t = p.h * z;
    out += `<rect data-plate="" x="${x}" y="${y - t}" width="${w}" height="${t}" stroke="#241637" stroke-width="2" fill="#622eb00a"/>
 <path d="M${x} ${y + 5}v24m0 -8h${w}m0 -16v24" fill="none" stroke="#622eb0"/>
 <text text-anchor="middle" x="${x + w / 2}" y="${y + 16}" fill="#622eb0" font-family="monospace">${p.w} mm</text>`;
    if (h) {
      const [a, b] = screen(h),
        r = (h.d * z) / 2;
      out += `<circle data-hole="" cx="${a}" cy="${b}" r="${r}" stroke="#241637" stroke-width="2" fill="white"/><text x="${a}" y="${b - r - 7}" text-anchor="middle">Ø${h.d}</text>`;
    }
    if (mode === "hole") {
      const c = center(p),
        [a, b] = screen(c),
        locked = v.x === c.x && v.y === c.y;
      if (locked)
        status.textContent = "Center snap · " + fmt(c.x) + ", " + fmt(c.y);
      out += `<path data-snap="" d="M${a - 13} ${b}h26M${a} ${b - 13}v26" stroke="#622eb0" stroke-width="2"/><circle cx="${a}" cy="${b}" r="6" stroke="#622eb0" fill="${locked ? "#622eb0" : "none"}"/>`;
    }
  }
  if (Number.isFinite(v.x) && Number.isFinite(v.y)) {
    const [a, b] = screen(v);
    out += `<circle cx="${a}" cy="${b}" r="4" fill="#622eb0"/>`;
    if (mode === "hole" && v.d > 0)
      out += `<circle cx="${a}" cy="${b}" r="${(v.d * z) / 2}" stroke="#622eb0" stroke-dasharray="5 4" fill="none"/>`;
  }
  svg.innerHTML = out;
}
function commit(next, tool) {
  if (!valid(next)) {
    status.textContent = "Check sizes and coordinates";
    return;
  }
  history.push(doc);
  doc = next;
  select(tool);
  fit();
}
$("form").oninput = render;
$("form").onsubmit = (e) => {
  e.preventDefault();
  commit({ ...doc, [mode]: values() }, mode);
};
$("#rect").onclick = () => select("plate");
$("#hole").onclick = () => select("hole");
$("#fit").onclick = fit;
$("#undo").onclick = () => {
  doc = history.pop();
  select("plate");
  fit();
};
$("#save").onclick = () => {
  if (!doc.plate) {
    status.textContent = "Apply a plate first";
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(doc)], { type: "application/json" }),
  );
  a.download = "draft.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
$("#open").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  // O ! inverte o teste de file. Se o valor for falso, vazio ou ausente, o return encerra a função.
  if (!file) return;
  try {
    const next = JSON.parse(await file.text());
    if (!valid(next)) throw Error();
    commit(next, "plate");
  } catch {
    status.textContent = "Invalid drawing · unchanged";
  }
};
const points = new Map();
let multi = false;
const local = (e) => [
  e.clientX - svg.getBoundingClientRect().left,
  e.clientY - svg.getBoundingClientRect().top,
];
function pair() {
  const [[x, y], [a, b]] = [...points.values()];
  return {
    mid: [(x + a) / 2, (y + b) / 2],
    dist: Math.max(1, Math.hypot(x - a, y - b)),
  };
}
function zoom(from, to, ratio) {
  const p = world(from);
  z = Math.max(0.0001, Math.min(100000, z * ratio));
  ox = to[0] - p.x * z;
  oy = to[1] + p.y * z;
  render();
}
svg.onpointerdown = (e) => {
  if (e.button !== 0) return;
  svg.setPointerCapture(e.pointerId);
  points.set(e.pointerId, local(e));
  multi = points.size > 1 || multi;
};
svg.onpointermove = (e) => {
  if (!points.has(e.pointerId) || points.size !== 2) return;
  const before = pair();
  points.set(e.pointerId, local(e));
  const after = pair();
  zoom(before.mid, after.mid, after.dist / before.dist);
};
svg.onpointerup =
  svg.onpointercancel =
  svg.onlostpointercapture =
    (e) => {
      if (!points.delete(e.pointerId)) return;
      if (!multi && e.type === "pointerup") {
        const p = world(local(e)),
          q = mode === "hole" ? snap(p, doc.plate, z) : p;
        fields[0].value = q === p ? fmt(q.x) : q.x;
        fields[1].value = q === p ? fmt(q.y) : q.y;
        render();
      }
      if (!points.size) multi = false;
    };
svg.onwheel = (e) => {
  e.preventDefault();
  zoom(local(e), local(e), Math.exp(-e.deltaY * 0.001));
};
select("plate");
new ResizeObserver(fit).observe(svg);
