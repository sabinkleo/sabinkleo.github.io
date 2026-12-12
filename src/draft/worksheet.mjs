// Owns worksheet controls and committed snapshots.
// Numeric fields map to mm, files to validated version 3 JSON.
// Started only by Sheet.astro on the two CAD routes.
import { blank, specs, parseDraft, numberMm, nearest } from "./sheet.mjs";
import { viewport } from "./viewport.mjs";
import { pdf } from "./pdf.mjs";
import { journal, change } from "./document.mjs";
import { hit, trimSegment, offsetItem } from "./geometry.mjs";
import { restore, store, download, readProject, svgFile } from "./io.mjs";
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
let operation, preview, pending;
function clearPreview() {
  preview = pending = null;
  if (operation) form.querySelector("button").disabled = true;
  view.draw();
}
function stage(op) {
  const item = doc.items[selected];
  if (
    op === "trim"
      ? item.kind !== "line"
      : !(
          ["line", "chain"].includes(item.kind) ||
          (item.kind === "rect" && !(item.angle % 90))
        )
  ) {
    reset();
    return say(
      op === "trim"
        ? tr("Choose a standalone line", "Escolha uma linha simples")
        : tr(
            "Line or axis-aligned rectangle",
            "Linha ou retângulo sem inclinação",
          ),
    );
  }
  operation = op;
  tool.disabled = style.disabled = true;
  const offset = op === "offset";
  form.innerHTML =
    (offset
      ? "<label>" +
        tr("Distance · mm", "Distância · mm") +
        '<input required inputmode="decimal" name="distance"></label>'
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
  if (offset)
    form.elements.distance.oninput = () => {
      clearPreview();
      say(hint);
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
      const { kept, removed } = trimSegment(
        item,
        doc.items.filter((e) => doc.layers[e.layer].visible),
        point,
        4 / z,
      );
      args = kept;
      ghost = { ...item, v: removed };
    } else {
      args = ghost = offsetItem(
        item,
        numberMm(form.elements.distance.value),
        point,
      );
    }
    pending = parseDraft(change(doc, selected, operation, args));
    preview = { item: ghost, remove };
    form.querySelector("button").disabled = false;
    say(
      remove
        ? tr("Remove red portion?", "Remover trecho vermelho?")
        : tr("Add green copy?", "Criar cópia verde?"),
    );
    view.draw();
  } catch (err) {
    const hints = {
      target: tr("Tap the selected line", "Toque na linha selecionada"),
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
      "Rectangle|Circle|Line|Polyline|Slot|Note|Independent H|Independent V|Linked Ø|Arc",
      "Retângulo|Círculo|Linha|Polilinha|Rasgo|Nota|H livre|V livre|Ø vinculado|Arco",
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
  $("#more").textContent = tr("Files", "Mais");
}
function fields() {
  second = false;
  const names = {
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
  if (["vertical", "horizontal"].includes(tool.value))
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
  operation = preview = pending = null;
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
  say("#" + (i + 1) + " · " + doc.layers[item.layer].name);
}
function tap(point, z) {
  const p = point.map((n, i) => n - doc.origin[i]);
  if (operation) return previewEdit(p, z);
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
  const q =
    snap &&
    nearest(
      doc.items.filter((e) => doc.layers[e.layer].visible),
      p,
      z,
    );
  let [x, y] = q || (snap ? p.map((n) => Math.round(n / grid) * grid) : p);
  const f = form.elements;
  if (ortho && second && ["line", "chain"].includes(tool.value)) {
    try {
      const a = numberMm(f[0].value),
        b = numberMm(f[1].value);
      if (Math.abs(x - a) > Math.abs(y - b)) y = b;
      else x = a;
    } catch {}
  }
  f[second ? 2 : 0].value = fmt(x);
  f[second ? 3 : 1].value = fmt(y);
  second = !!f.a && !second;
  say(
    (q ? tr("Snap ", "Ímã ") : snap ? tr("Grid ", "Grade ") : "") +
      fmt(x) +
      " / " +
      fmt(y),
  );
  view.draw([x, y], snap);
}
function refresh() {
  if (!doc.layers[active]) active = 0;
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
form.onsubmit = (e) => {
  e.preventDefault();
  if (operation) {
    if (pending) commit(pending);
    return;
  }
  const kind = tool.value;
  try {
    const v = [...form.querySelectorAll("input")].map((f) =>
      f.name === "t" ? f.value : numberMm(f.value),
    );
    const layer = selected >= 0 ? doc.items[selected].layer : active;
    if (doc.layers[layer].locked || !doc.layers[layer].visible)
      return say(tr("Layer locked or hidden", "Camada bloqueada ou oculta"));
    const item = {
      ...(doc.items[selected] || { measure: measured }),
      kind,
      v,
      style: style.value,
      layer,
      detached: false,
    };
    if (
      ortho &&
      ["line", "chain"].includes(kind) &&
      v[0] !== v[2] &&
      v[1] !== v[3]
    )
      return say(tr("Ortho requires equal X or Y", "Orto exige X ou Y iguais"));
    if (selected >= 0) edit("replace", item);
    else {
      const origin =
        !doc.items.length &&
        doc.origin.every((n) => !n) &&
        (v[0] < doc.margin + 8 || v[1] < doc.margin + 25)
          ? [35, 55]
          : doc.origin;
      commit({ ...doc, origin, items: [...doc.items, item] });
    }
    if (kind === "chain") {
      form.elements[0].value = fmt(v[2]);
      form.elements[1].value = fmt(v[3]);
      second = true;
    }
    say(doc.items.length + tr(" objects", " objetos"));
  } catch {
    say(
      tr("Check numbers, lengths or text", "Confira valores, medidas ou texto"),
    );
  }
};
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
  labels();
  say(
    tr(
      "Tap edge · Select again for list",
      "Toque na borda ou selecione de novo",
    ),
  );
};

$("#snap").onclick = () => {
  snap = !snap;
  labels();
  view.draw();
};
$("#cancel").onclick = reset;
$("#fit").onclick = view.fit;
$("#lang").onclick = () => {
  pt = !pt;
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
    commit(await readProject(file));
    active = 0;
    labels();
    view.fit();
  } catch {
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
      "<b>First angle · 100 × 50 × 75 mm</b><p>Draw a stepped base with a Ø40 boss, Ø20 bore and end slot. Place the top view below the front and the left view to its right.</p><p>Origin at lower left. Tap start and end for lines and dimensions. Rectangles and slots use lower left and size. Circles use center and diameter. Polyline adds connected segments. Snap finds centers, ends and line midpoints.</p><p>Pinch or wheel to zoom. Esc cancels, Ctrl+Z undoes. Download a copy with Save. Browser autosave can be cleared. H/V use independent witness points. Linked dimensions follow the object. Print A4 at actual size (100%) and check the bar.</p><p>Use Linked Ø or Select twice → object → Dimensions. Select an edge to edit. V selects, Delete removes, Ctrl+Shift+Z redoes. Files sets automatic dimensions. Arc uses center, radius, start and CCW sweep. Start near zero to shift the page origin. Files adjusts the offset.</p>",
      "<b>1º diedro · 100 × 50 × 75 mm</b><p>Desenhe uma base escalonada com ressalto Ø40, furo Ø20 e rasgo na ponta. Coloque a vista superior abaixo da frontal e a lateral esquerda à direita.</p><p>Origem no canto inferior esquerdo. Toque no início e no fim das linhas e cotas. Para retângulos e rasgos, informe canto inferior esquerdo e tamanho. Para círculos, centro e diâmetro. A polilinha cria segmentos ligados. O ímã encontra centros, pontas e meios de linha.</p><p>Use dois dedos ou a roda do mouse. Esc cancela e Ctrl+Z desfaz. Baixe uma cópia com Salvar. O navegador pode apagar os dados locais. Cotas H/V usam pontos independentes. As vinculadas acompanham o objeto. Imprima em A4 a 100% e confira a barra.</p><p>Use Ø vinculado ou Selecionar duas vezes → objeto → Cotas. V seleciona, Delete apaga, Ctrl+Shift+Z refaz. Em Mais, ative cotas automáticas. O arco usa centro, raio, início e giro anti-horário. Ajuste a origem em Mais.</p>",
    ),
  );
document.addEventListener("keydown", (e) => {
  if (panel.open) return;
  if (e.target.tagName === "INPUT") {
    if (e.key === "Escape") {
      e.target.blur();
      reset();
    }
    return;
  }
  if (e.key === "Escape") reset();
  if (e.key.toLowerCase() === "v") $("#select").click();
  if (e.key === "Delete" && selected >= 0) edit("delete");
  if (e.key.toLowerCase() === "s" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("#save").click();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "#redo" : "#undo").click();
  }
});
labels();
fields();

const menu = menus({
  $,
  tr,
  modal,
  commit,
  edit,
  stage,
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
