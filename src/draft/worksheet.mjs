// Owns worksheet controls and committed snapshots.
// Numeric fields map to mm, files to validated version 2 JSON.
// Started only by Sheet.astro on the two CAD routes.
import { blank, specs, parseDraft, numberMm, nearest } from "./sheet.mjs";
import { viewport } from "./viewport.mjs";
import { pdf } from "./pdf.mjs";
const $ = (s) => document.querySelector("#desk " + s);
const tool = $("#tool"),
  style = $("#style"),
  form = $("form"),
  panel = $("dialog");
let doc = blank(),
  pt = document.documentElement.lang === "pt-BR",
  second = false,
  snap = true;
const history = [];
const tr = (a, b) => (pt ? b : a);
const say = (s) => ($("output").textContent = s);
const fmt = (n) => String(+n.toFixed(7)).replace(".", pt ? "," : ".");
const view = viewport($("svg"), () => ({ doc, pt }), tap);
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
    ["undo", "Undo", "Desfazer"],
    ["cancel", "Cancel", "Cancelar"],
    ["snap", snap ? "Snap ✓" : "Snap –", snap ? "Ímã ✓" : "Ímã –"],
  ])
    $("#" + id).textContent = tr(en, br);
  options(
    tool,
    Object.keys(specs),
    tr(
      "Rectangle|Circle|Line|Polyline|Slot|Note|H dimension|V dimension|Circle + Ø",
      "Retângulo|Círculo|Linha|Polilinha|Rasgo|Nota|Cota H|Cota V|Círculo + Ø",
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
  $("#undo").disabled = !history.length;
}
function fields() {
  second = false;
  const names = {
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
    tr("Add", "Criar") +
    "</button>";
  say(tr("Tap a point or enter values", "Toque ou digite as medidas"));
  view.draw();
}
function tap(p, z) {
  const q = snap && nearest(doc.items, p, z);
  const [x, y] = q || p;
  const f = form.elements;
  f[second ? 2 : 0].value = fmt(x);
  f[second ? 3 : 1].value = fmt(y);
  second = !!f.a && !second;
  say((q ? tr("Snap ", "Ímã ") : "") + fmt(x) + " / " + fmt(y));
  view.draw([x, y], !!q);
}
function commit(next) {
  parseDraft(next);
  history.push(doc);
  if (history.length > 100) history.shift();
  doc = next;
  labels();
  fields();
}
form.onsubmit = (e) => {
  e.preventDefault();
  const kind = tool.value;
  try {
    const v = [...form.querySelectorAll("input")].map((f) =>
      f.name === "t" ? f.value : numberMm(f.value),
    );
    commit({ ...doc, items: [...doc.items, { kind, v, style: style.value }] });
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
tool.onchange = fields;
$("#snap").onclick = () => {
  snap = !snap;
  labels();
  view.draw();
};
$("#cancel").onclick = fields;
$("#fit").onclick = view.fit;
$("#lang").onclick = () => {
  pt = !pt;
  labels();
  fields();
};
$("#undo").onclick = () => {
  if (history.length) {
    doc = history.pop();
    labels();
    fields();
    view.fit();
  }
};
function download(name, bytes, type) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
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
    commit(parseDraft(JSON.parse(await file.text())));
    view.fit();
  } catch {
    say(tr("Invalid file · unchanged", "Arquivo inválido · sem alterações"));
  }
};
function modal(html) {
  panel.innerHTML =
    html + '<button id="close">' + tr("Close", "Fechar") + "</button>";
  $("#close").onclick = () => panel.close();
  panel.showModal();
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
      '</option></select><button id="apply">' +
      tr("Apply", "Aplicar") +
      "</button><output></output>",
  );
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
      '<b>First angle · 100 × 50 × 75 mm</b><p>Draw a stepped base with a Ø40 boss, Ø20 bore and end slot. Place the top view below the front and the left view to its right.</p><p>Origin at lower left. Tap start and end for lines and dimensions. Rectangles and slots use lower left and size. Circles use center and diameter. Polyline adds connected segments. Snap finds centers, ends and line midpoints.</p><p>Pinch or wheel to zoom. Esc cancels, Ctrl+Z undoes. Save before leaving. Print A4 at actual size (100%) and check the bar.</p><a href="/tools/cad/plate/">Quick plate · EN</a>',
      "<b>1º diedro · 100 × 50 × 75 mm</b><p>Desenhe uma base escalonada com ressalto Ø40, furo Ø20 e rasgo na ponta. Coloque a vista superior abaixo da frontal e a lateral esquerda à direita.</p><p>Origem no canto inferior esquerdo. Toque no início e no fim das linhas e cotas. Para retângulos e rasgos, informe canto inferior esquerdo e tamanho. Para círculos, centro e diâmetro. A polilinha cria segmentos ligados. O ímã encontra centros, pontas e meios de linha.</p><p>Use dois dedos ou a roda do mouse. Esc cancela e Ctrl+Z desfaz. Salve antes de sair. Imprima em A4 a 100% e confira a barra.</p>",
    ),
  );
document.addEventListener("keydown", (e) => {
  if (panel.open || e.target.tagName === "INPUT") return;
  if (e.key === "Escape") fields();
  if ((e.ctrlKey || e.metaKey) && e.key === "z") {
    e.preventDefault();
    $("#undo").click();
  }
});
labels();
fields();
