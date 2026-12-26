// ASCII model-space geometry only. Never infer units from coordinates or locale.
// No document writes occur until the user accepts a fully validated preview.
import { blank, parseDraft } from "./sheet.mjs";
import { primitives } from "./precision.mjs";
export const units = {
  1: ["in", 25.4],
  2: ["ft", 304.8],
  4: ["mm", 1],
  5: ["cm", 10],
  6: ["m", 1000],
};
const supported = ["LINE", "CIRCLE", "ARC", "LWPOLYLINE"];
// Ao chamar numeric, o primeiro argumento chega como s. Siga esse nome até a próxima operação.
function numeric(s) {
  if (
    !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) ||
    !Number.isFinite(+s)
  )
    throw Error("DXF number");
  return +s;
}
function scan(text) {
  if (text.includes("\0")) throw Error("Binary");
  const lines = text.trim().split(/\r\n?|\n/);
  if (lines.length % 2) throw Error("DXF pairs");
  let section = "",
    expectName = false,
    source = 0,
    expectUnits = false,
    ended = false,
    found = false;
  // entities começa sem itens. Procure um push para descobrir como a lista cresce.
  const entities = [];
  for (let i = 0; i < lines.length; i += 2) {
    const code = numeric(lines[i].trim()),
      value = lines[i + 1].trim();
    if (code === 999) continue;
    if (ended || !Number.isInteger(code)) throw Error("Invalid group");
    if (expectName) {
      if (code !== 2) throw Error("Missing section");
      section = value;
      if (section === "ENTITIES") found = true;
      expectName = false;
    } else if (code === 0 && value === "SECTION" && !section) expectName = true;
    else if (code === 0 && value === "ENDSEC" && section) section = "";
    else if (code === 0 && value === "EOF" && !section) ended = true;
    else if (section === "HEADER") {
      if (expectUnits) {
        if (code !== 70 || !Number.isInteger(numeric(value)))
          throw Error("Invalid units");
        source = +value;
      }
      expectUnits = code === 9 && value === "$INSUNITS";
    } else if (section === "ENTITIES") {
      if (code === 0) entities.push({ name: value, tags: [] });
      else entities.at(-1).tags.push([code, value]);
    }
  }
  if (!found || !ended || expectUnits) throw Error("Incomplete DXF");
  return { entities, source };
}
function convert({ name, tags }, scale) {
  const one = (code, fallback) =>
    numeric(tags.find(([k]) => k === code)?.[1] ?? fallback);
  const at = (a, b) => [one(a) * scale, one(b) * scale];
  const item = (kind, v) => ({ kind, v, style: "solid" });
  if (!supported.includes(name)) return name;
  if (one(67, 0) !== 0) return name + " (paper space)";
  if (
    tags.some(
      ([k, v]) => [30, 31, 38, 39, 210, 220].includes(k) && numeric(v) !== 0,
    ) ||
    one(230, 1) !== 1
  )
    return name + " (3D)";
  if (name === "LINE") return [item("line", [...at(10, 20), ...at(11, 21)])];
  if (name === "CIRCLE")
    return [item("circle", [...at(10, 20), 2 * one(40) * scale])];
  if (name === "ARC") {
    const start = one(50),
      delta = one(51) - start;
    if (!delta || Math.abs(delta) > 360) throw Error("Angle");
    return [
      item("arc", [
        ...at(10, 20),
        one(40) * scale,
        start,
        (delta + 360) % 360 || 360,
      ]),
    ];
  }
  if (tags.some(([k, v]) => k === 42 && numeric(v) !== 0))
    return name + " (bulge)";
  if (tags.some(([k, v]) => [40, 41, 43].includes(k) && numeric(v) !== 0))
    return name + " (width)";
  const pts = [];
  for (const [k, v] of tags) {
    if (k === 10) pts.push([numeric(v) * scale]);
    if (k === 20) pts.at(-1).push(numeric(v) * scale);
  }
  if (
    pts.length < 2 ||
    pts.length !== one(90) ||
    pts.some((p) => p.length !== 2)
  )
    throw Error("Vertices");
  if (one(70, 0) & 1) pts.push(pts[0]);
  return pts.slice(1).map((q, i) => item("chain", [...pts[i], ...q]));
}
function bounds(items) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  // O for…of percorre os valores de items. Em cada volta, item representa um deles.
  for (const item of items) {
    const [a] = primitives(item);
    const pts = [a.at(0), a.at(a.length)];
    if (a.r) {
      const [x, y] = a.p;
      for (const q of [
        [x - a.r, y],
        [x + a.r, y],
        [x, y - a.r],
        [x, y + a.r],
      ])
        if (a.inside(a.param(q))) pts.push(q);
    }
    for (const [x, y] of pts) {
      box[0] = Math.min(x, box[0]);
      box[1] = Math.min(y, box[1]);
      box[2] = Math.max(x, box[2]);
      box[3] = Math.max(y, box[3]);
    }
  }
  return box;
}
export function previewDXF(text, choice = 0) {
  const { entities, source } = scan(text);
  const code = source || choice;
  if (!code) return { needsUnits: true };
  if (!Object.hasOwn(units, code)) throw Error("units");
  const [unit, scale] = units[code];
  const counts = new Map(),
    skipped = new Map(),
    items = [];
  for (const e of entities) {
    const result = convert(e, scale);
    const skip = typeof result === "string";
    const group = skip ? skipped : counts,
      key = skip ? result : e.name;
    group.set(key, (group.get(key) || 0) + 1);
    if (!skip) {
      if (items.length + result.length > 10000) throw Error("Oversize");
      items.push(...result);
    }
  }
  const doc = parseDraft({ ...blank(), items });
  const box = items.length ? bounds(doc.items) : null;
  if (box)
    doc.origin = [30 - box[0], 45 - box[1]].map((n) => Math.min(100000, n));
  return { unit, scale, counts, skipped, box, doc: parseDraft(doc) };
}
export function openDXF(text, { modal, tr, $, commit, view, fmt }) {
  const panel = $("dialog");
  const render = (choice) => {
    const result = previewDXF(text, choice);
    if (result.needsUnits) {
      modal(
        "<b>" +
          tr(
            "Unitless DXF · choose source units",
            "DXF sem unidade · escolha a origem",
          ) +
          '</b><select id="sourceUnit"><option value="">—</option>' +
          Object.entries(units)
            .map(
              ([k, [unit]]) =>
                '<option value="' + k + '">' + unit + "</option>",
            )
            .join("") +
          "</select>",
      );
      $("#sourceUnit").onchange = (e) => {
        if (!e.target.value) return;
        try {
          render(+e.target.value);
        } catch {
          modal(tr("Invalid DXF · unchanged", "DXF inválido · sem alterações"));
        }
      };
      return;
    }
    const { unit, scale, counts, skipped, box, doc } = result;
    const summary = (group) =>
      Array.from(group, ([key, n]) => key + " × " + n).join(" · ");
    modal(
      "<b>" +
        tr("DXF preview", "Prévia DXF") +
        '</b><p id="conversion"></p><p id="counts"></p><p id="bounds"></p><p id="skipped" role="status"></p>' +
        (box
          ? '<button id="replaceDXF">' +
            tr("Replace drawing", "Substituir desenho") +
            "</button>"
          : ""),
    );
    $("#conversion").textContent = "1 " + unit + " = " + fmt(scale) + " mm";
    $("#counts").textContent = summary(counts);
    $("#skipped").textContent = skipped.size
      ? tr("Skipped · ", "Ignorados · ") + summary(skipped)
      : "";
    if (!box) {
      $("#bounds").textContent = tr(
        "No supported geometry",
        "Sem geometria compatível",
      );
      return;
    }
    const [x, y, u, v] = box.map(fmt);
    $("#bounds").textContent =
      tr("Bounds", "Limites") +
      " (" +
      x +
      " / " +
      y +
      ") → (" +
      u +
      " / " +
      v +
      ") mm";
    $("#replaceDXF").onclick = () => {
      commit(doc);
      panel.close();
      view.focus(
        [box[0], box[1], box[2] - box[0], box[3] - box[1]],
        doc.origin,
      );
    };
  };
  render(0);
}
