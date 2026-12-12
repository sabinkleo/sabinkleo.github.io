// Modal project, object and layer commands.
// Numeric transform arguments use millimeters or counterclockwise degrees.
// Worksheet owns all writes and validates every result.
import { dxf } from "./dxf.mjs";
import { blank, numberMm } from "./sheet.mjs";
import { download, svgFile } from "./io.mjs";
export function menus({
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
  get,
  setActive,
  prefs,
}) {
  const panel = $("dialog");
  const button = (id, label) =>
    '<button id="' + id + '">' + label + "</button>";
  const input = (id, label, type = "decimal") =>
    "<label>" +
    label +
    '<input id="' +
    id +
    '" inputmode="' +
    type +
    '"></label>';
  const check = (id, label) =>
    '<label><input type="checkbox" id="' + id + '"> ' + label + "</label>";
  const pick = (id) => '<select id="' + id + '"></select>';
  const run = (id, fn) =>
    ($("#" + id).onclick = () => {
      try {
        fn();
        panel.close();
      } catch {
        panel.querySelector("output").textContent = tr(
          "Invalid or unsupported operation",
          "Operação inválida ou incompatível",
        );
      }
    });
  function list() {
    const { doc } = get();
    modal(
      "<b>" +
        tr("Choose object", "Objeto") +
        "</b><p>" +
        pick("items") +
        "</p>" +
        button("pick", tr("Edit", "Editar")) +
        "<output></output>",
    );
    doc.items.forEach((e, i) => {
      const layer = doc.layers[e.layer];
      const label = Array.from($("#tool").options).find(
        (o) => o.value === e.kind,
      ).text;
      const o = new Option(
        "#" + (i + 1) + " · " + label + " · " + e.v.join(" / "),
        i,
      );
      o.disabled = layer.locked || !layer.visible;
      $("#items").add(o);
    });
    $("#pick").onclick = () => {
      if (!$("#items").value) return;
      choose(+$("#items").value);
      object();
    };
  }
  function object() {
    const { doc, selected } = get(),
      item = doc.items[selected];
    const dim = ["rect", "line", "chain", "circle", "arc", "slot"].includes(
      item.kind,
    );
    const rotate = ["rect", "line", "chain", "slot", "arc"].includes(item.kind);
    modal(
      "<b>#" +
        (selected + 1) +
        " · " +
        doc.layers[item.layer].name
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;") +
        "</b><p>" +
        button("values", tr("Edit values", "Editar valores")) +
        (dim
          ? button(
              "measure",
              tr("Linked dimensions", "Cotas vinculadas") +
                (item.measure ? " ✓" : ""),
            )
          : "") +
        '</p><div style="display:flex;gap:6px">' +
        input("dx", "ΔX") +
        input("dy", "ΔY") +
        "</div>" +
        button("trim", tr("Trim", "Aparar")) +
        button("offset", tr("Offset", "Deslocar")) +
        button("move", tr("Move", "Mover")) +
        button("copy", tr("Duplicate", "Duplicar")) +
        (rotate
          ? input(
              "degrees",
              tr("Degrees around first point", "Graus em torno do 1º ponto"),
            ) + button("rotate", tr("Rotate", "Girar"))
          : "") +
        "<p>" +
        pick("target") +
        button("assign", tr("Set layer", "Definir camada")) +
        "</p>" +
        button("delete", tr("Delete", "Excluir")) +
        "<output></output>",
    );
    $("#dx").value = $("#dy").value = 0;
    doc.layers.forEach((l, i) => {
      const o = new Option(l.name, i);
      o.disabled = l.locked || !l.visible;
      $("#target").add(o);
    });
    $("#target").value = item.layer;
    for (const op of ["trim", "offset"]) run(op, () => stage(op));
    run("values", () => {});
    run("assign", () =>
      edit("replace", { ...item, layer: +$("#target").value }),
    );
    if (dim)
      run("measure", () =>
        edit("replace", { ...item, measure: !item.measure }),
      );
    for (const op of ["move", "copy"])
      run(op, () =>
        edit(op, [numberMm($("#dx").value), numberMm($("#dy").value)]),
      );
    if (rotate)
      run("rotate", () => edit("rotate", [numberMm($("#degrees").value)]));
    run("delete", () => edit("delete"));
  }
  $("#layers").onclick = () => {
    const { doc, active } = get();
    modal(
      "<b>" +
        tr("Drawing layer", "Camada de desenho") +
        "</b><p>" +
        pick("layer") +
        "</p>" +
        input("name", tr("Name", "Nome"), "text") +
        check("visible", tr("Visible", "Visível")) +
        check("locked", tr("Locked", "Bloqueada")) +
        button("use", tr("Apply & use", "Aplicar e usar")) +
        button("create", tr("Add layer", "Criar camada")) +
        "<output></output>",
    );
    doc.layers.forEach((l, i) => $("#layer").add(new Option(l.name, i)));
    const pickLayer = () => {
      const l = doc.layers[+$("#layer").value];
      $("#name").value = l.name;
      $("#visible").checked = l.visible;
      $("#locked").checked = l.locked;
    };
    $("#layer").value = active;
    $("#layer").onchange = pickLayer;
    pickLayer();
    for (const action of ["use", "create"])
      run(action, () => {
        const layers = doc.layers.slice(),
          i = action === "use" ? +$("#layer").value : layers.length;
        layers[i] = {
          name: $("#name").value,
          visible: $("#visible").checked,
          locked: $("#locked").checked,
        };
        commit({ ...doc, layers });
        setActive(i);
        say(layers[i].name);
      });
  };
  $("#more").onclick = () => {
    const { doc, pt, grid, measured } = get();
    modal(
      "<b>" +
        tr("Project", "Projeto") +
        "</b><p>" +
        button("new", tr("New drawing", "Novo desenho")) +
        button("export", "SVG") +
        button("dxf", "DXF") +
        button("objects", tr("Objects", "Objetos")) +
        "</p>" +
        check("auto", tr("Dimension new geometry", "Cotar novas formas")) +
        input("grid", tr("Grid step · mm", "Grade · mm")) +
        '<div style="display:flex;gap:6px">' +
        input("ox", tr("Origin X", "Origem X")) +
        input("oy", tr("Origin Y", "Origem Y")) +
        "</div>" +
        button("prefs", tr("Apply", "Aplicar")) +
        "<output></output>",
    );
    $("#grid").value = grid;
    $("#auto").checked = measured;
    $("#ox").value = doc.origin[0];
    $("#oy").value = doc.origin[1];
    run("new", () => {
      commit(blank());
      setActive(0);
      view.fit();
    });
    run("export", () =>
      download("Draft.svg", svgFile(doc, pt), "image/svg+xml"),
    );
    $("#dxf").onclick = () => {
      const { bytes, warning } = dxf(doc, pt);
      modal(
        "<b>DXF · mm</b><p>" +
          warning +
          "</p><p>" +
          tr(
            "Geometry only · layer names simplified. Keep the JSON project.",
            "Só geometria · nomes de camadas simplificados. Guarde o projeto JSON.",
          ) +
          "</p>" +
          button("downloadDXF", tr("Download DXF", "Baixar DXF")),
      );
      run("downloadDXF", () => download("Draft.dxf", bytes, "application/dxf"));
    };
    $("#objects").onclick = list;
    run("prefs", () => {
      const step = numberMm($("#grid").value);
      if (step < 0.001) throw Error();
      const origin = [numberMm($("#ox").value), numberMm($("#oy").value)];
      const auto = $("#auto").checked;
      commit({ ...doc, origin });
      prefs(auto, step);
    });
  };
  return { object, list };
}
