// Local-only project persistence and vector download.
// Versioned native JSON maps to validated mm geometry.
// Used by both standalone and served worksheet.
import { parseDraft, blank, page } from "./sheet.mjs";
// Aqui scene vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { scene, dash } from "./scene.mjs";
const key = "vertice.draft.v3",
  limit = 4 * 1024 * 1024;
export function restore() {
  for (const name of [key, key + ".last"]) {
    try {
      const bytes = localStorage.getItem(name);
      if (bytes) return parseDraft(JSON.parse(bytes));
    } catch {}
  }
  return blank();
}
export function store(doc) {
  const bytes = JSON.stringify(doc);
  try {
    const previous = localStorage.getItem(key);
    if (previous && previous !== bytes) {
      try {
        parseDraft(JSON.parse(previous));
        localStorage.setItem(key + ".last", previous);
      } catch {}
    }
    localStorage.setItem(key, bytes);
    return true;
  } catch {
    return false;
  }
}
export async function readProject(file) {
  if (file.size > limit) throw Error("Oversize");
  return parseDraft(JSON.parse(await file.text()));
}
export function download(name, bytes, type) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function svgFile(doc, pt) {
  const [w, h] = page(doc);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", w + "mm");
  svg.setAttribute("height", h + "mm");
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  for (const { points, style, x, y, t, size } of scene(doc, pt)) {
    const el = document.createElementNS(
      svg.namespaceURI,
      points ? "path" : "text",
    );
    if (points) {
      el.setAttribute(
        "d",
        points
          .map(
            (p, i) =>
              (!i ? "M" : p.length === 2 ? "L" : "C") +
              p.map((v, k) => (k % 2 ? h - v : v)).join(" "),
          )
          .join(""),
      );
      el.setAttribute("stroke", "#241637");
      el.setAttribute("fill", "none");
      el.setAttribute("stroke-width", style === "solid" ? ".35" : ".2");
      if (dash[style]) el.setAttribute("stroke-dasharray", dash[style]);
    } else {
      el.setAttribute("x", x);
      el.setAttribute("y", h - y);
      el.setAttribute("font-size", size);
      el.setAttribute("font-family", "sans-serif");
      el.textContent = t;
    }
    svg.append(el);
  }
  return new XMLSerializer().serializeToString(svg);
}
