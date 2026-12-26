// ASCII DXF geometry export, in model millimeters with no sheet offset.
// The Files menu shows omissions before offering the download.
import { expand } from "./plate.mjs";
import { turn } from "./geometry.mjs";
// Ao chamar exchangeParts, o primeiro argumento chega como item. Siga esse nome até a próxima operação.
function exchangeParts(item) {
  if (item.kind !== "slot") return expand(item);
  const [x, y, w, h] = item.v,
    r = Math.min(w, h) / 2;
  const angle = (item.angle || 0) + (w < h ? 90 : 0);
  const a = turn([x + r, y + r], [x, y], item.angle || 0);
  const b = turn([a[0] + Math.abs(w - h), a[1]], a, angle);
  if (w === h) return [{ ...item, kind: "circle", v: [...a, 2 * r] }];
  const side = (t) => ({
    ...item,
    kind: "line",
    v: [
      ...turn([a[0], a[1] + t], a, angle),
      ...turn([b[0], b[1] + t], b, angle),
    ],
  });
  return [
    side(r),
    side(-r),
    { ...item, kind: "arc", v: [...a, r, angle + 90, 180] },
    { ...item, kind: "arc", v: [...b, r, angle - 90, 180] },
  ];
}
export function dxf(doc, pt) {
  const lines = [];
  const put = (...parts) => lines.push(...parts);
  const section = (name) => put(0, "SECTION", 2, name);
  const end = () => put(0, "ENDSEC");
  let handle = 256;
  const next = () => (handle++).toString(16).toUpperCase();
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma layers.
  const layers = doc.layers.map(
    ({ name }, i) =>
      "L" +
      (i + 1) +
      "_" +
      name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_"),
  );
  const skipped = new Set();
  function entity(type, layer, subclass) {
    put(0, type, 5, next(), 100, "AcDbEntity", 8, layer, 100, subclass);
  }
  section("HEADER");
  put(
    9,
    "$ACADVER",
    1,
    "AC1015",
    9,
    "$INSUNITS",
    70,
    4,
    9,
    "$MEASUREMENT",
    70,
    1,
    9,
    "$HANDSEED",
    5,
    "FFFFF",
  );
  end();
  section("TABLES");
  put(
    0,
    "TABLE",
    2,
    "LAYER",
    5,
    next(),
    100,
    "AcDbSymbolTable",
    70,
    layers.length + 1,
  );
  for (const [i, name] of ["0", ...layers].entries()) {
    const layer = doc.layers[i - 1];
    put(
      0,
      "LAYER",
      5,
      next(),
      100,
      "AcDbSymbolTableRecord",
      100,
      "AcDbLayerTableRecord",
      2,
      name,
      70,
      layer?.locked ? 4 : 0,
      62,
      layer?.visible === false ? -7 : 7,
      6,
      "CONTINUOUS",
    );
  }
  put(0, "ENDTAB");
  end();
  section("ENTITIES");
  if (doc.items.some((e) => e.kind === "plate"))
    skipped.add(pt ? "cotas paramétricas" : "driving dimensions");
  for (const {
    kind,
    layer,
    v: [x, y, a, b, c],
    angle,
    style,
    measure,
  } of doc.items.flatMap(exchangeParts)) {
    const name = layers[layer];
    if (style !== "solid")
      skipped.add(pt ? "traços especiais" : "stroke patterns");
    if (measure || ["horizontal", "vertical", "diameter"].includes(kind))
      skipped.add(pt ? "cotas" : "dimensions");
    const poly = (points, closed) => {
      entity("LWPOLYLINE", name, "AcDbPolyline");
      put(90, points.length, 70, closed ? 1 : 0);
      for (const [u, v] of points) put(10, u, 20, v);
    };
    switch (kind) {
      case "line":
        entity("LINE", name, "AcDbLine");
        put(10, x, 20, y, 30, 0, 11, a, 21, b, 31, 0);
        break;
      case "chain":
        poly(
          [
            [x, y],
            [a, b],
          ],
          false,
        );
        break;
      case "rect":
        poly(
          [
            [x, y],
            [x + a, y],
            [x + a, y + b],
            [x, y + b],
          ].map((p) => turn(p, [x, y], angle)),
          true,
        );
        break;
      case "diameter":
      case "circle":
      case "arc": {
        const arc = kind === "arc" && c !== 360;
        entity(arc ? "ARC" : "CIRCLE", name, "AcDbCircle");
        put(10, x, 20, y, 30, 0, 40, kind === "arc" ? a : a / 2);
        if (arc) {
          const norm = (n) => ((n % 360) + 360) % 360;
          put(100, "AcDbArc", 50, norm(b), 51, norm(b + c));
        }
        break;
      }

      case "note":
        skipped.add(pt ? "notas" : "notes");
        break;
      case "horizontal":
      case "vertical":
        break;
      default:
        throw Error("Unsupported geometry");
    }
  }
  end();
  put(0, "EOF");
  const warning =
    (pt ? "Sem folha ou legenda." : "No sheet or title block.") +
    (skipped.size
      ? (pt ? " Omitidos: " : " Omitted: ") + [...skipped].join(", ")
      : "");
  return { bytes: lines.join("\r\n") + "\r\n", warning };
}
