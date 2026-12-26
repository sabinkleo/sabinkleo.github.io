// Owns worksheet controls and committed snapshots.
// Numeric fields map to mm, files to validated version 3 JSON.
// Started only by Sheet.astro on the two CAD routes.
import { specs, parseDraft, numberMm } from "./sheet.mjs";
import { plateError, validatePlate } from "./plate.mjs";
import { openDXF } from "./import-dxf.mjs";
import { viewport } from "./viewport.mjs";
import { pdf } from "./pdf.mjs";
import { journal, change } from "./document.mjs";
import { hit, offsetItem } from "./geometry.mjs";
import { restore, store, download, readProject, svgFile } from "./io.mjs";
import {
  trimEntity,
  pattern,
  snapPoint,
  connected,
  offsetRun,
} from "./precision.mjs";
import { menus } from "./menus.mjs";
const $ = (s) => document.querySelector("#desk " + s);
const tool = $("#tool"),
  style = $("#style"),
  form = $("form"),
  panel = $("dialog");
let doc = restore(),
  pt = document.documentElement.lang === "pt-BR",
  second = false,
  snap = true;
const history = journal(doc);
let guides = false;
let active = 0,
  selected = -1,
  picking = false,
  ortho = false,
  grid = 5,
  measured = false;
const trLayer = () => doc.layers[active];
const tr = (a, b) => (pt ? b : a);
const say = (s) => ($("output").textContent = s);
const fmt = (n) => String(+n.toFixed(7)).replace(".", pt ? "," : ".");
const modes = {
  endpoint: true,
  midpoint: true,
  center: true,
  intersection: true,
};
let operation,
  preview,
  pending,
  fixed = false,
  lastSide,
  run;
function clearPreview() {
  preview = pending = null;
  $("#whole").hidden = true;
  if (operation) form.querySelector("button").disabled = true;
}
// Ao chamar startPattern, o primeiro argumento chega como op. Siga esse nome até a próxima operação.
function startPattern(op, seeds, [dx, dy]) {
  form.classList.remove("driving");
  operation = op;
  tool.disabled = style.disabled = true;
  const grid = op === "pattern";
  const fields = grid
    ? [
        ["spacingX", "ΔX", dx],
        ["spacingY", "ΔY", dy],
        ["countX", "N X", 2],
        ["countY", "N Y", 1],
      ]
    : [
        ["dx", "ΔX", dx],
        ["dy", "ΔY", dy],
        ["count", tr("Copies", "Cópias"), 1],
      ];
  form.innerHTML =
    fields
      .map(
        ([key, label, value]) =>
          "<label>" +
          label +
          '<input name="' +
          key +
          '" required inputmode="decimal" value="' +
          fmt(value) +
          '"></label>',
      )
      .join("") +
    '<button type="submit">' +
    tr("Apply", "Aplicar") +
    "</button>";
  form.oninput = () => {
    clearPreview();
    try {
      const items = pattern(
        seeds,
        fields.map(([key]) => numberMm(form.elements[key].value)),
        10000 - doc.items.length,
      );
      pending = parseDraft({ ...doc, items: [...doc.items, ...items] });
      preview = { items };
      form.querySelector("button").disabled = false;
      say(
        items.length +
          tr(" new holes", " furos novos") +
          (grid ? tr(" · N includes original", " · N inclui original") : ""),
      );
    } catch {
      say(
        tr(
          "Use nonzero spacing and whole counts",
          "Use passos não nulos e quantidades inteiras",
        ),
      );
    }
    view.draw();
  };
  form.oninput();
}
function stage(op) {
  const item = doc.items[selected];
  form.classList.remove("driving");
  operation = op;
  tool.disabled = style.disabled = true;
  const offset = op === "offset";
  run =
    offset && item.kind === "chain" ? connected(doc.items, selected) : [item];
  form.innerHTML =
    (offset
      ? "<label>" +
        tr("Distance · mm", "Distância · mm") +
        '<input required inputmode="decimal" name="distance"></label>'
      : "") +
    (run.length > 1
      ? '<label class="join"><input type="checkbox" checked name="join">' +
        tr("Join", "Unir") +
        " × " +
        run.length +
        "</label>"
      : "") +
    '<button type="submit" disabled>' +
    (offset ? tr("Offset", "Deslocar") : tr("Trim", "Aparar")) +
    "</button>";
  clearPreview();
  const hint = offset
    ? item.kind === "rect"
      ? tr(
          "Enter mm · tap inside or outside",
          "Digite mm · toque dentro ou fora",
        )
      : tr("Enter mm · tap a side", "Digite mm · toque de um lado")
    : tr("Tap the part to remove", "Toque no trecho a remover");
  say(hint);
  view.draw();
  form.oninput = () => {
    if (lastSide) previewEdit(...lastSide);
    else {
      clearPreview();
      say(hint);
      view.draw();
    }
  };
}
function previewEdit(point, z) {
  clearPreview();
  const item = doc.items[selected],
    remove = operation === "trim";
  try {
    let args, ghost;
    if (remove) {
      if (hit([item], point, z) < 0) throw Error("target");
      const cut = trimEntity(
        item,
        doc.items.filter((e) => doc.layers[e.layer].visible),
        point,
        1 / z,
      );
      args = cut.kept;
      ghost = cut.removed;
    } else {
      lastSide = [point, z];
      const distance = numberMm(form.elements.distance.value);
      args = ghost = form.elements.join?.checked
        ? offsetRun(run, item, distance, point)
        : [offsetItem(item, distance, point)];
    }
    pending = parseDraft(change(doc, selected, operation, args));
    preview = { items: remove ? [ghost] : ghost, remove };
    const whole = remove && !args.length;
    $("#whole").hidden = !whole;
    form.querySelector("button").disabled = whole;
    say(
      whole
        ? tr(
            "No bounded cut · remove entire object?",
            "Sem corte · remover objeto inteiro?",
          )
        : remove
          ? tr("Remove red portion?", "Remover trecho vermelho?")
          : tr("Add green copy?", "Criar cópia verde?"),
    );
    view.draw();
  } catch (err) {
    view.draw();
    const hints = {
      target: tr("Tap the selected edge", "Toque na borda selecionada"),
      near: tr("Tap farther from the cut", "Toque longe do corte"),
      overlap: tr("Overlapping lines", "Linhas sobrepostas"),
      crossing: tr("No crossing", "Sem interseção"),
      side: tr("Tap away from the edge", "Toque fora da borda"),
      collapse: tr("Inset too large", "Recuo grande demais"),
    };
    say(
      hints[err.message] ||
        tr(
          "Check positive distance and limits",
          "Confira distância positiva e limites",
        ),
    );
  }
}

const view = viewport(
  $("svg"),
  () => ({ doc, pt, selected, grid, snap, guides, preview }),
  tap,
  hover,
);
const options = (node, keys, labels) => {
  const value = node.value;
  node.replaceChildren(
    ...keys.map((key, i) => new Option(labels.split("|")[i], key)),
  );
  if (value) node.value = value;
};
function labels() {
  document.documentElement.lang = pt ? "pt-BR" : "en";
  for (const [id, en, br] of [
    ["lang", "PT", "EN"],
    ["open", "Open", "Abrir"],
    ["save", "Save", "Salvar"],
    ["fit", "Fit", "Ajustar"],
    ["undo", "↶", "↶"],
    [
      "select",
      selected >= 0 ? "Actions" : "Select",
      selected >= 0 ? "Ações" : "Selecionar",
    ],
    ["layers", "Layers", "Camadas"],
    ["ortho", "Ortho", "Orto"],
    ["cancel", "Cancel", "Cancelar"],
    ["snap", snap ? "Snap ✓" : "Snap –", snap ? "Ímã ✓" : "Ímã –"],
  ])
    $("#" + id).textContent = tr(en, br);
  options(
    tool,
    Object.keys(specs),
    tr(
      "Rectangle|Circle|Line|Polyline|Slot|Note|Independent H|Independent V|Linked Ø|Arc|4-hole plate",
      "Retângulo|Círculo|Linha|Polilinha|Rasgo|Nota|H livre|V livre|Ø vinculado|Arco|Placa 4 furos",
    ),
  );
  options(
    style,
    ["solid", "hidden", "center"],
    tr("Visible|Hidden|Center", "Visível|Oculta|Eixo"),
  );
  tool.ariaLabel = tr("Tool", "Ferramenta");
  style.ariaLabel = tr("Stroke", "Traço");
  $("#help").ariaLabel = tr("Exercise", "Exercício");
  $("#undo").disabled = !history.undoable;
  $("#redo").disabled = !history.redoable;
  for (const [id, en, br] of [
    ["undo", "Undo", "Desfazer"],
    ["redo", "Redo", "Refazer"],
    ["more", "Project", "Projeto"],
  ])
    $("#" + id).ariaLabel = tr(en, br);
  for (const [id, on] of [
    ["select", picking || selected >= 0],
    ["ortho", ortho],
    ["snap", snap],
  ])
    $("#" + id).setAttribute("aria-pressed", String(on));
  $("#layers").title = trLayer().name;
  $("#whole").textContent = tr("Delete all of it", "Remover inteiro");
  $("#modes").textContent = tr("Snaps", "Ímãs");
  $("#more").textContent = tr("Files", "Mais");
}
function fields() {
  second = false;
  const names = {
    i: tr("Margin X", "Margem X"),
    j: tr("Margin Y", "Margem Y"),
    r: "R",
    s: tr("Start °", "Início °"),
    u: tr("Sweep °", "Giro °"),
    x: "X",
    y: "Y",
    a: "X2",
    b: "Y2",
    d: "Ø",
    w: tr("Width", "Larg."),
    h: tr("Height", "Alt."),
    t: tr("Text", "Texto"),
  };
  form.innerHTML =
    [...specs[tool.value]]
      .map(
        (key) =>
          "<label>" +
          names[key] +
          '<input required name="' +
          key +
          '" ' +
          (key === "t" ? 'maxlength="60"' : 'inputmode="decimal"') +
          "></label>",
      )
      .join("") +
    '<button type="submit">' +
    (selected >= 0 ? tr("Apply", "Aplicar") : tr("Add", "Criar")) +
    "</button>";
  form.classList.toggle("driving", tool.value === "plate");
  if (tool.value === "plate") {
    say(
      tr("Parametric plate · driving mm", "Placa paramétrica · medidas em mm"),
    );
    if (selected < 0) {
      [0, 0, 100, 75, 10, 15, 15].forEach(
        (n, i) => (form.elements[i].value = n),
      );
      ghost();
      return;
    }
  } else if (["vertical", "horizontal"].includes(tool.value))
    say(
      tr(
        "Independent · verify after edits",
        "Cota livre · confira após editar",
      ),
    );
  else if (tool.value === "diameter")
    say(
      tr("Linked Ø · center and diameter", "Ø vinculado · centro e diâmetro"),
    );
  else say(tr("Tap a point or enter values", "Toque ou digite as medidas"));
  view.draw();
}

function endOperation() {
  operation = preview = pending = lastSide = run = null;
  fixed = false;
  $("#whole").hidden = true;
  form.oninput = () => ghost();
  tool.disabled = style.disabled = false;
}
function reset() {
  endOperation();
  selected = -1;
  picking = false;
  labels();
  fields();
}
function choose(i) {
  const item = doc.items[i];
  if (!item || !doc.layers[item.layer].visible || doc.layers[item.layer].locked)
    return say(
      tr(
        "Choose a visible unlocked object",
        "Escolha um objeto visível e livre",
      ),
    );
  endOperation();
  selected = i;
  picking = false;
  tool.value = item.kind;
  style.value = item.style;
  labels();
  fields();
  item.v.forEach(
    (v, k) =>
      (form.elements[k].value =
        typeof v === "string" ? v : String(v).replace(".", pt ? "," : ".")),
  );
  if (item.kind === "plate") view.focus(item.v, doc.origin);
  else if (["line", "chain"].includes(item.kind)) {
    const [x, y, a, b] = item.v;
    say(
      "L " +
        fmt(Math.hypot(a - x, b - y)) +
        " mm · " +
        fmt((Math.atan2(b - y, a - x) * 180) / Math.PI) +
        "°",
    );
  } else say("#" + (i + 1) + " · " + doc.layers[item.layer].name);
}
function resolvePoint(p, z) {
  const q =
    snap &&
    snapPoint(
      doc.items.filter((e) => doc.layers[e.layer].visible),
      p,
      z,
      modes,
    );
  let [x, y] =
    q?.point || (snap ? p.map((n) => Math.round(n / grid) * grid) : p);
  const f = form.elements;
  if (ortho && second && ["line", "chain"].includes(tool.value)) {
    try {
      const a = numberMm(f[0].value),
        b = numberMm(f[1].value);
      if (Math.abs(x - a) > Math.abs(y - b)) y = b;
      else x = a;
    } catch {}
  }

  return { x, y, q: q && x === q.point[0] && y === q.point[1] ? q : null };
}
function hover(point, z) {
  if (
    picking ||
    fixed ||
    (!operation && (tool.value === "plate" || selected >= 0))
  )
    return;
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma p.
  const p = point.map((n, i) => n - doc.origin[i]);
  if (operation) {
    if (["trim", "offset"].includes(operation)) previewEdit(p, z);
    return;
  }
  const { x, y, q } = resolvePoint(p, z);
  const values = [...form.querySelectorAll("input")].map((f) => f.value);
  values.splice(second ? 2 : 0, 2, fmt(x), fmt(y));
  ghost(values, [x, y], q?.type);
}
function tap(point, z) {
  const p = point.map((n, i) => n - doc.origin[i]);
  if (operation) {
    if (["trim", "offset"].includes(operation)) {
      fixed = true;
      previewEdit(p, z);
    }
    return;
  }
  if (picking) {
    const i = hit(
      doc.items.map((e) =>
        doc.layers[e.layer].visible && !doc.layers[e.layer].locked ? e : null,
      ),
      p,
      z,
    );
    if (i >= 0) {
      choose(i);
      return;
    } else say(tr("Tap an edge or use list", "Toque na borda ou use a lista"));
    return;
  }
  const { q, x, y } = resolvePoint(p, z);
  const f = form.elements;
  f[second ? 2 : 0].value = fmt(x);
  f[second ? 3 : 1].value = fmt(y);
  second = !!f.a && !second;
  say(
    (q ? tr("Snap ", "Ímã ") : snap ? tr("Grid ", "Grade ") : "") +
      fmt(x) +
      " / " +
      fmt(y),
  );
  ghost(undefined, [x, y], q?.type);
}
function refresh() {
  if (!doc.layers[active]) active = 0;
  if (tool.value === "plate") tool.value = "rect";
  $("#persist").hidden = store(doc);
  $("#persist").textContent = tr(
    "Autosave failed · download now",
    "Falha ao salvar · baixe o arquivo",
  );
  reset();
}
function commit(next) {
  doc = history.write(next);
  refresh();
}
function edit(op, args) {
  const next = change(doc, selected, op, args);
  commit(next);
}
function candidate(
  values = [...form.querySelectorAll("input")].map((f) => f.value),
) {
  const kind = tool.value;
  const v = values.map((s, i) => (specs[kind][i] === "t" ? s : numberMm(s)));
  if (kind === "plate") validatePlate(v);
  const layer = selected >= 0 ? doc.items[selected].layer : active;
  if (doc.layers[layer].locked || !doc.layers[layer].visible)
    throw Error("locked");
  if (
    ortho &&
    ["line", "chain"].includes(kind) &&
    v[0] !== v[2] &&
    v[1] !== v[3]
  )
    throw Error("ortho");
  const item = {
    ...(doc.items[selected] || { measure: measured }),
    kind,
    v,
    style: style.value,
    layer,
    detached: false,
  };
  let origin = doc.origin;
  if (!doc.items.length && origin.every((n) => !n)) {
    if (kind === "plate") {
      // Initial sheet placement only. Driving edits never move the model origin.
      origin = [
        (doc.landscape ? 148.5 : 105) - v[0] - v[2] / 2,
        (doc.landscape ? 115 : 158) - v[1] - v[3] / 2,
      ];
    } else if (v[0] < doc.margin + 8 || v[1] < doc.margin + 25)
      origin = [35, 55];
  }
  return { item, origin };
}
function ghost(values, marker, type) {
  preview = null;
  try {
    const { item, origin } = candidate(values);
    const { items } = parseDraft({ ...doc, items: [item] });
    preview = { items, origin, replace: selected };
    if (item.kind === "plate") {
      say(
        tr(
          "Preview · apply driving values",
          "Prévia · aplicar cotas de controle",
        ),
      );
      if (!marker) return view.focus(item.v, origin);
    }
  } catch (err) {
    if (plateError(err.message, tr)) say(plateError(err.message, tr));
  }
  view.draw(marker, type);
}
form.onsubmit = (e) => {
  e.preventDefault();
  if (operation) {
    if (pending && $("#whole").hidden) commit(pending);
    return;
  }
  const kind = tool.value;
  try {
    const { item, origin } = candidate();
    const v = item.v;
    const index = selected >= 0 ? selected : doc.items.length;
    if (selected >= 0) edit("replace", item);
    else commit({ ...doc, origin, items: [...doc.items, item] });
    if (kind === "plate") {
      choose(index);
      return;
    }
    if (kind === "chain") {
      form.elements[0].value = fmt(v[2]);
      form.elements[1].value = fmt(v[3]);
      second = true;
    }
    say(doc.items.length + tr(" objects", " objetos"));
  } catch (err) {
    say(
      plateError(err.message, tr) ||
        {
          locked: tr("Layer locked or hidden", "Camada bloqueada ou oculta"),
          ortho: tr("Ortho requires equal X or Y", "Orto exige X ou Y iguais"),
        }[err.message] ||
        tr(
          "Check numbers, lengths or text",
          "Confira valores, medidas ou texto",
        ),
    );
  }
};
$("#whole").onclick = () => {
  if (pending && operation === "trim") commit(pending);
};
style.onchange = () => ghost();
tool.onchange = reset;
$("#ortho").onclick = () => {
  ortho = !ortho;
  labels();
};
$("#select").onclick = () => {
  if (operation) choose(selected);
  if (selected >= 0) return menu.object();
  if (picking) return menu.list();
  picking = true;
  preview = null;
  view.draw();
  labels();
  say(
    tr(
      "Tap edge · Select again for list",
      "Toque na borda ou selecione de novo",
    ),
  );
};

$("#modes").onclick = () => {
  const names = tr(
    "Endpoint|Midpoint|Center|Intersection",
    "Extremidade|Ponto médio|Centro|Interseção",
  ).split("|");
  modal(
    "<b>" +
      tr("Object snaps · 16 px", "Ímãs de objeto · 16 px") +
      "</b>" +
      Object.keys(modes)
        .map(
          (k, i) =>
            '<label><input type="checkbox" id="' +
            k +
            '"> ' +
            names[i] +
            "</label>",
        )
        .join(""),
  );
  for (const k of Object.keys(modes)) {
    const el = $("#" + k);
    el.checked = modes[k];
    el.onchange = () => {
      modes[k] = el.checked;
      snap = true;
      labels();
    };
  }
};
$("#snap").onclick = () => {
  snap = !snap;
  labels();
  view.draw();
};
$("#cancel").onclick = () => {
  if (tool.value === "plate") tool.value = "rect";
  reset();
};
$("#fit").onclick = view.fit;
$("#lang").onclick = () => {
  pt = !pt;
  $("#guide").href = tr("/tools/cad/guide/", "/pt/tools/cad/guide/");
  $("#guide").ariaLabel = tr("Vértice Draft · Plate guide", "Vértice Draft · Guia da placa");
  reset();
};
for (const id of ["undo", "redo"])
  $("#" + id).onclick = () => {
    doc = history.step(id === "redo");
    refresh();
    view.fit();
  };
$("#save").onclick = () =>
  download("Draft.json", JSON.stringify(doc), "application/json");
$("#pdf").onclick = () => {
  download("Draft.pdf", pdf(doc, pt), "application/pdf");
  say(tr("Print A4 · Actual size / 100%", "A4 · Tamanho real / 100%"));
};
$("#open").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (/\.dxf$/i.test(file.name)) {
      if (file.size > 4194304) throw Error("Oversize");
      return openDXF(await file.text(), { modal, tr, $, commit, view, fmt });
    }
    commit(await readProject(file));
    active = 0;
    labels();
    view.fit();
  } catch (error) {
    if (error.message === "units")
      return say(tr("Unsupported DXF units", "Unidade DXF incompatível"));
    say(tr("Invalid file · unchanged", "Arquivo inválido · sem alterações"));
  }
};
function modal(html) {
  panel.innerHTML =
    html + '<button id="close">' + tr("Close", "Fechar") + "</button>";
  $("#close").onclick = () => panel.close();
  if (!panel.open) panel.showModal();
}
$("#settings").onclick = () => {
  modal(
    "<b>A4 · 1:1</b><label>" +
      tr("Title", "Título") +
      '<input id="title" maxlength="60"></label><label>' +
      tr("Margin · mm", "Margem · mm") +
      '<input id="margin" inputmode="decimal"></label><select id="orientation"><option>' +
      tr("Portrait", "Retrato") +
      "</option><option>" +
      tr("Landscape", "Paisagem") +
      '</option></select><label><input type="checkbox" id="guides"> ' +
      tr(
        "First-angle guides · screen only",
        "Guias do 1º diedro · só na tela",
      ) +
      '</label><button id="apply">' +
      tr("Apply", "Aplicar") +
      "</button><output></output>",
  );
  $("#guides").checked = guides;
  $("#title").value = doc.title;
  $("#margin").value = fmt(doc.margin);
  $("#orientation").selectedIndex = +doc.landscape;
  $("#apply").onclick = () => {
    try {
      commit({
        ...doc,
        title: $("#title").value,
        margin: numberMm($("#margin").value),
        landscape: !!$("#orientation").selectedIndex,
      });
      guides = $("#guides").checked;
      view.fit();
      panel.close();
    } catch {
      $("dialog output").textContent = tr(
        "Margin 0–30, Latin text",
        "Margem 0–30, texto latino",
      );
    }
  };
};
$("#help").onclick = () =>
  modal(
    tr(
      "<b>First angle · 100 × 50 × 75 mm</b><p>Draw a stepped base with a Ø40 boss, Ø20 bore and end slot. Place the top view below the front and the left view to its right.</p><p>Origin at lower left. Tap start and end for lines and dimensions. Rectangles and slots use lower left and size. Circles use center and diameter. Polyline adds connected segments. Snaps controls endpoints, midpoints, centers and intersections. Select an edge, then Actions to trim, offset or pattern. Tap a side or a cut and confirm. Choose 4-hole plate to drive all four holes. Margins run from edge to center. Open accepts editable JSON or ASCII DXF geometry.</p><p>Pinch or wheel to zoom. Esc cancels, Ctrl+Z undoes. Download a copy with Save. Browser autosave can be cleared. H/V use independent witness points. Linked dimensions follow the object. Print A4 at actual size (100%) and check the bar.</p><p>Use Linked Ø or Select twice → object → Dimensions. Select an edge to edit. V selects, Delete removes, Ctrl+Shift+Z redoes. Files sets automatic dimensions. Arc uses center, radius, start and CCW sweep. Start near zero to shift the page origin. Files adjusts the offset.</p>",
      "<b>1º diedro · 100 × 50 × 75 mm</b><p>Desenhe uma base escalonada com ressalto Ø40, furo Ø20 e rasgo na ponta. Coloque a vista superior abaixo da frontal e a lateral esquerda à direita.</p><p>Origem no canto inferior esquerdo. Toque no início e no fim das linhas e cotas. Para retângulos e rasgos, informe canto inferior esquerdo e tamanho. Para círculos, centro e diâmetro. A polilinha cria segmentos ligados. Em Ímãs, escolha extremidades, pontos médios, centros e interseções. Selecione uma borda e use Ações para aparar, deslocar ou repetir. Toque no trecho ou no lado e confirme. Em Placa 4 furos, as margens vão da borda ao centro. Abra um JSON editável ou a geometria de um DXF ASCII.</p><p>Use dois dedos ou a roda do mouse. Esc cancela e Ctrl+Z desfaz. Baixe uma cópia com Salvar. O navegador pode apagar os dados locais. Cotas H/V usam pontos independentes. As vinculadas acompanham o objeto. Imprima em A4 a 100% e confira a barra.</p><p>Use Ø vinculado ou Selecionar duas vezes → objeto → Cotas. V seleciona, Delete apaga, Ctrl+Shift+Z refaz. Em Mais, ative cotas automáticas. O arco usa centro, raio, início e giro anti-horário. Ajuste a origem em Mais.</p>",
    ),
  );
document.addEventListener("keydown", (e) => {
  if (panel.open) return;
  const modifier = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (e.key === "Escape") {
    e.target.blur();
    $("#cancel").click();
    return;
  }
  if (modifier && ["y", "z"].includes(key)) {
    e.preventDefault();
    $(key === "y" || e.shiftKey ? "#redo" : "#undo").click();
    return;
  }
  if (
    e.key === "Enter" &&
    (operation || !e.target.matches("select,button:focus-visible"))
  ) {
    e.preventDefault();
    if (!$("#whole").hidden) {
      if (fixed) $("#whole").click();
    } else if (!form.querySelector("button").disabled) form.requestSubmit();
    return;
  }
  if (e.target.tagName === "INPUT") return;
  if (key === "v" && !modifier) $("#select").click();
  if (["Delete", "Backspace"].includes(e.key) && selected >= 0) {
    e.preventDefault();
    edit("delete");
  }
  if (e.key.toLowerCase() === "s" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("#save").click();
  }
});
reset();

const menu = menus({
  $,
  tr,
  modal,
  commit,
  edit,
  stage,
  startPattern,
  choose,
  reset,
  view,
  say,
  get: () => ({ doc, selected, active, pt, measured, grid }),
  setActive: (i) => {
    active = i;
    reset();
  },
  prefs: (m, g) => {
    measured = m;
    grid = g;
  },
});
if (location.protocol !== "file:" && "serviceWorker" in navigator) {
  const ready = (ok) => {
    const indicator = $("#deskReady");
    indicator.textContent = ok ? "✓" : "!";
    indicator.title = ok
      ? tr("Ready offline", "Disponível offline")
      : tr(
          "Offline update failed. Save a copy.",
          "Falha na atualização offline. Baixe uma cópia.",
        );
    indicator.setAttribute("aria-label", indicator.title);
    if (!ok) say(indicator.title);
  };
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data === "cached" || e.data === "unavailable")
      ready(e.data === "cached");
  });
  navigator.serviceWorker
    .register("./sw.js", { scope: "./" })
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => reg.active.postMessage("prepare"))
    .catch(() => ready(false));
}
form.addEventListener("focusin", (e) => {
  if (e.target.tagName === "INPUT")
    setTimeout(() => e.target.scrollIntoView({ block: "nearest" }), 300);
});
