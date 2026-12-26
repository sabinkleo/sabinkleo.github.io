// Owns camera fit, gesture suppression and SVG output.
// World mm map to CSS px with inverted Y.
// Worksheet supplies current document and receives released taps.

import { page } from "./sheet.mjs";
import { scene, dash } from "./scene.mjs";
export function viewport(svg, get, tap, hover) {
  let ox = 0,
    oy = 0,
    z = 1;
  const world = ([x, y]) => [(x - ox) / z, (oy - y) / z];
  const local = (e) => [
    e.clientX - svg.getBoundingClientRect().left,
    e.clientY - svg.getBoundingClientRect().top,
  ];
  // Ao chamar draw, o primeiro argumento chega como marker. Siga esse nome até a próxima operação.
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
      if (id === preview?.replace && id >= 0) continue;
      if (points) {
        const d = points
          .map((p, i) => (!i ? "M" : p.length === 2 ? "L" : "C") + p.join(" "))
          .join("");
        html +=
          '<path fill="none" d="' +
          d +
          '" stroke="' +
          (id >= 0 && id === selected && !["dim", "center"].includes(style)
            ? "#df5200"
            : style === "dim" || style === "center"
              ? "#622eb0"
              : "#241637") +
          '" stroke-width="' +
          Math.max(
            (id >= 0 && id === selected && !["dim", "center"].includes(style)
              ? 2
              : 0.95) / z,
            style === "solid" ? 0.4 : 0.22,
          ) +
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
          (doc.items[id]?.kind === "plate"
            ? Math.max(size, Math.min(5.5, 12 / z))
            : size) +
          '" fill="#5b496f" font-family="Arial,sans-serif">' +
          t.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
          "</text>";
    }
    if (preview) {
      const { items, remove, origin = doc.origin } = preview;
      const color = remove ? "#d02246" : "#007b69";
      html +=
        '<g data-preview="" fill="none" stroke="' +
        color +
        '" stroke-width="' +
        2 / z +
        '" stroke-linecap="round">';
      for (const { points, x, y, t, size, style } of scene(
        { ...doc, origin, items },
        pt,
        true,
      )) {
        if (points) {
          const d = points
            .map(
              (p, i) => (!i ? "M" : p.length === 2 ? "L" : "C") + p.join(" "),
            )
            .join("");
          html +=
            '<path d="' +
            d +
            '"' +
            (["dim", "center"].includes(style)
              ? ' stroke-width="' + 1 / z + '"'
              : "") +
            "/>";
        } else
          html +=
            '<text transform="translate(' +
            x +
            " " +
            y +
            ') scale(1 -1)" font-size="' +
            (items[0]?.kind === "plate"
              ? Math.max(size, Math.min(5.5, 12 / z))
              : size) +
            '" stroke="none" fill="' +
            color +
            '" font-family="sans-serif">' +
            t.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
            "</text>";
      }
      for (const {
        kind,
        v: [x, y],
      } of items)
        if (["circle", "diameter"].includes(kind)) {
          html +=
            '<path transform="translate(' +
            (x + origin[0]) +
            " " +
            (y + origin[1]) +
            ") scale(" +
            1 / z +
            ')" stroke-width="1.5" d="M-4 0H4 M0 -4V4"/>';
        }
      html += "</g>";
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
          ')" data-locked="' +
          !!locked +
          '" data-snap="' +
          (locked || "free") +
          '" stroke="#622eb0" fill="#f5eeff" stroke-width="2">' +
          ({
            endpoint: '<rect x="-6" y="-6" width="12" height="12"/>',
            midpoint: '<path d="M0 -8L8 6H-8Z"/>',
            intersection: '<path d="M-7 -7L7 7M-7 7L7 -7"/>',
            center: '<circle r="8"/><path d="M-12 0H12M0 -12V12"/>',
          }[locked] || '<path d="M-9 0H9M0 -9V9"/>') +
          "</g>"
        : "");
  }
  function fit() {
    manual = false;
    const [w, h] = page(get().doc);
    z = Math.min((svg.clientWidth - 18) / w, (svg.clientHeight - 18) / h);
    ox = (svg.clientWidth - w * z) / 2;
    oy = (svg.clientHeight + h * z) / 2;
    draw();
  }
  function focus([x, y, w, h], origin) {
    manual = true;
    z = Math.min(
      300,
      (svg.clientWidth - 24) / (w + 36),
      Math.max(24, svg.clientHeight - 24) / (h + 40),
    );
    ox = svg.clientWidth / 2 - (origin[0] + x + w / 2) * z;
    oy = svg.clientHeight / 2 + (origin[1] + y + h / 2) * z;
    draw();
  }
  let dragStart;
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
    manual = true;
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
    if (e.pointerType === "mouse") dragStart = local(e);
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    multi ||= pointers.size > 1;
  };
  svg.onpointermove = (e) => {
    const here = local(e);
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === "mouse" && !pointers.size) hover(world(here), z);
      return;
    }
    if (
      dragStart &&
      e.pointerType === "mouse" &&
      (multi || Math.hypot(here[0] - dragStart[0], here[1] - dragStart[1]) > 4)
    ) {
      multi = true;
      zoom(pointers.get(e.pointerId), here, 1);
    }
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
  let width = 0,
    height = 0,
    manual = false;
  new ResizeObserver(() => {
    // Keep the camera still across tray changes. Reframe for rotation or keyboard.
    const resized =
      width !== svg.clientWidth || Math.abs(svg.clientHeight - height) > 100;
    // O ! inverte o teste de resized. Se o valor for falso, vazio ou ausente, o return encerra a função.
    if (!resized) return;
    const { preview, doc, selected } = get();
    const plate = preview?.items[0] || doc.items[selected];
    if (plate?.kind === "plate" && manual)
      focus(plate.v, preview?.origin || doc.origin);
    else if (width !== svg.clientWidth || !manual) fit();
    else {
      oy += (svg.clientHeight - height) / 2;
      draw();
    }
    height = svg.clientHeight;
    width = svg.clientWidth;
  }).observe(svg);
  return { draw, fit, focus };
}
