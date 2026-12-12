// Owns camera fit, gesture suppression and SVG output.
// World mm map to CSS px with inverted Y.
// Worksheet supplies current document and receives released taps.
import { anchors } from "./geometry.mjs";
import { page } from "./sheet.mjs";
import { scene, dash } from "./scene.mjs";
export function viewport(svg, get, tap) {
  let ox = 0,
    oy = 0,
    z = 1;
  const world = ([x, y]) => [(x - ox) / z, (oy - y) / z];
  const local = (e) => [
    e.clientX - svg.getBoundingClientRect().left,
    e.clientY - svg.getBoundingClientRect().top,
  ];
  function draw(marker, locked) {
    const { doc, pt, selected, grid, snap, guides, preview } = get();
    const [w, h] = page(doc);
    let html =
      '<g transform="translate(' +
      ox +
      " " +
      oy +
      ") scale(" +
      z +
      " " +
      -z +
      ')"><rect width="' +
      w +
      '" height="' +
      h +
      '" fill="white"/>';
    const [x0, y0] = doc.origin;
    if (snap && grid * z >= 5) {
      html +=
        '<defs><pattern id="dots" patternUnits="userSpaceOnUse" x="' +
        x0 +
        '" y="' +
        y0 +
        '" width="' +
        grid +
        '" height="' +
        grid +
        '"><circle cx=".25" cy=".25" r=".25" fill="#aa95c4"/></pattern></defs><polygon points="0,0 ' +
        w +
        ",0 " +
        w +
        "," +
        h +
        " 0," +
        h +
        '" fill="url(#dots)"/>';
    }
    if (x0 || y0)
      html +=
        '<g transform="translate(' +
        x0 +
        " " +
        y0 +
        ')"><line x1="-3" x2="5" stroke="#622eb0" stroke-width=".35"/><line y1="-3" y2="5" stroke="#622eb0" stroke-width=".35"/></g>';
    for (const { id, points, style, x, y, t, size } of scene(doc, pt)) {
      if (points) {
        const d = points
          .map((p, i) => (!i ? "M" : p.length === 2 ? "L" : "C") + p.join(" "))
          .join("");
        html +=
          '<path fill="none" d="' +
          d +
          '" stroke="' +
          (id >= 0 && id === selected
            ? "#df5200"
            : style === "dim" || style === "center"
              ? "#622eb0"
              : "#241637") +
          '" stroke-width="' +
          Math.max(0.85 / z, style === "solid" ? 0.4 : 0.22) +
          '" stroke-dasharray="' +
          (dash[style] || "none") +
          '"/>';
      } else
        html +=
          '<text transform="translate(' +
          x +
          " " +
          y +
          ') scale(1 -1)" font-size="' +
          size +
          '" font-family="Arial,sans-serif">' +
          t.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
          "</text>";
    }
    if (preview) {
      const { item, remove } = preview;
      const points =
        item.kind === "rect"
          ? anchors(item).slice(5)
          : anchors(item).slice(0, 2);
      const path =
        points.map((p) => p.join(" ")).join("L") +
        (item.kind === "rect" ? "Z" : "");
      html +=
        '<path data-preview="" transform="translate(' +
        x0 +
        " " +
        y0 +
        ')" d="M' +
        path +
        '" fill="none" stroke="' +
        (remove ? "#d02246" : "#007b69") +
        '" stroke-width="' +
        3 / z +
        '" stroke-linecap="round"/>';
    }
    if (marker) marker = marker.map((v, i) => v + doc.origin[i]);
    if (guides) {
      const left = w * 0.63,
        top = h * 0.5;
      html +=
        '<g fill="#74579b" font-size="4" text-anchor="middle"><path d="M' +
        left +
        " 32V" +
        (h - 10) +
        "M10 " +
        top +
        "H" +
        (w - 10) +
        '" stroke="#9772bb" stroke-width=".3" stroke-dasharray="3 2"/>';
      for (const [x, y, en, br] of [
        [left / 2, h - 19, "FRONT", "FRONTAL"],
        [(left + w) / 2, h - 19, "LEFT", "ESQUERDA"],
        [left / 2, top - 10, "TOP", "SUPERIOR"],
      ])
        html +=
          '<text transform="translate(' +
          x +
          " " +
          y +
          ') scale(1 -1)">' +
          (pt ? br : en) +
          "</text>";
      html += "</g>";
    }
    svg.innerHTML =
      html +
      "</g>" +
      (marker
        ? '<g transform="translate(' +
          (ox + marker[0] * z) +
          " " +
          (oy - marker[1] * z) +
          ')" stroke="#622eb0" stroke-width="2"><circle data-locked="' +
          locked +
          '" r="9" fill="' +
          (locked ? "#c8a6ff" : "none") +
          '"/><path d="M-15 0H15M0 -15V15"/></g>'
        : "");
  }
  function fit() {
    const [w, h] = page(get().doc);
    z = Math.min((svg.clientWidth - 18) / w, (svg.clientHeight - 18) / h);
    ox = (svg.clientWidth - w * z) / 2;
    oy = (svg.clientHeight + h * z) / 2;
    draw();
  }
  const pointers = new Map();
  let multi = false,
    frame;
  function pair() {
    const [[x, y], [a, b]] = [...pointers.values()];
    return {
      mid: [(x + a) / 2, (y + b) / 2],
      span: Math.max(1, Math.hypot(x - a, y - b)),
    };
  }
  function zoom(from, to, ratio) {
    const p = world(from);
    z = Math.min(300, Math.max(0.2, z * ratio));
    ox = to[0] - p[0] * z;
    oy = to[1] + p[1] * z;
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        const group = svg.firstElementChild;
        group.setAttribute(
          "transform",
          "translate(" + ox + " " + oy + ") scale(" + z + " " + -z + ")",
        );
        group.nextElementSibling?.remove();
      });
  }
  svg.onpointerdown = (e) => {
    if (e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    multi ||= pointers.size > 1;
  };
  svg.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prior = pointers.size === 2 && pair();
    pointers.set(e.pointerId, local(e));
    if (prior) {
      const next = pair();
      zoom(prior.mid, next.mid, next.span / prior.span);
    }
  };
  svg.onpointerup =
    svg.onpointercancel =
    svg.onlostpointercapture =
      (e) => {
        if (!pointers.delete(e.pointerId)) return;
        if (!multi && e.type === "pointerup") tap(world(local(e)), z);
        if (!pointers.size) multi = false;
      };
  svg.onwheel = (e) => {
    e.preventDefault();
    zoom(local(e), local(e), Math.exp(-e.deltaY * 0.001));
  };
  let width = 0;
  new ResizeObserver(() => {
    if (width !== svg.clientWidth) {
      width = svg.clientWidth;
      fit();
    }
  }).observe(svg);
  return { draw, fit };
}
