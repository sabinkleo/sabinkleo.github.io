// Writes single-page PDF with unscaled vector operators.
// Converts mm to points at the output boundary, text is Latin-1.
// Called by worksheet PDF download.
import { scene, dash } from "./scene.mjs";
import { page } from "./sheet.mjs";
export function pdf(doc, pt) {
  const units = (n) => ((n * 72) / 25.4).toFixed(4);
  const pair = (p) => p.map(units).join(" ");
  let stream = "";
  for (const { points, style, x, y, t, size } of scene(doc, pt)) {
    if (points) {
      const pattern = dash[style]?.split(" ").map(units).join(" ") || "";
      stream +=
        "[" +
        pattern +
        "] 0 d " +
        units(style === "solid" ? 0.35 : 0.2) +
        " w\n";
      points.forEach(
        (p, i) =>
          (stream +=
            pair(p) + (!i ? " m\n" : p.length === 2 ? " l\n" : " c\n")),
      );
      stream += "S\n";
    } else {
      const hex = Array.from(t, (c) =>
        c.charCodeAt(0).toString(16).padStart(2, "0"),
      ).join("");
      stream +=
        "BT /F " +
        units(size) +
        " Tf " +
        pair([x, y]) +
        " Td <" +
        hex +
        "> Tj ET\n";
    }
  }
  let file = "%PDF-1.4\n";
  // offsets começa sem itens. Procure um push para descobrir como a lista cresce.
  const offsets = [];
  for (const body of [
    " /Type /Catalog /Pages 2 0 R",
    " /Type /Pages /Count 1 /Kids [3 0 R]",
    " /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
      pair(page(doc)) +
      "] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R",
    " /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding",
    " /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ]) {
    offsets.push(file.length);
    file +=
      offsets.length +
      " 0 obj\n<<" +
      body +
      (body.endsWith("endstream") ? "" : " >>") +
      "\nendobj\n";
  }
  const pos = file.length;
  file +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  return (
    file + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + pos + "\n%%EOF\n"
  );
}
