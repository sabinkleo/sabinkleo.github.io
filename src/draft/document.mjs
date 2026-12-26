// Immutable editing and bounded undo history.
// Takes a validated document and model-space edit values.
// Called by worksheet controls before persistence.
import { turn } from "./geometry.mjs";
import { parseDraft, specs } from "./sheet.mjs";
export function change(doc, index, op, args = []) {
  const items = doc.items.slice();
  const old = items[index];
  if (!old || doc.layers[old.layer].locked || !doc.layers[old.layer].visible)
    throw Error("Locked");
  const e = { ...old, v: old.v.slice() },
    v = e.v;
  const segment = specs[e.kind] === "xyab";
  if (op === "delete") items.splice(index, 1);
  else if (op === "trim") {
    items.splice(
      index,
      1,
      ...args.map((part) => ({
        ...old,
        ...(Array.isArray(part) ? { v: part } : part),
        measure: args.length === 1 && old.measure,
      })),
    );
  } else if (op === "offset")
    items.push(...(Array.isArray(args) ? args : [args]));
  else if (op === "replace") items[index] = args;
  else {
    if (op === "rotate") {
      if (segment) {
        if (["horizontal", "vertical"].includes(e.kind)) throw Error("Witness");
        v.splice(2, 2, ...turn(v.slice(2), v, args[0]));
      } else if (e.kind === "arc") v[3] = (v[3] + args[0]) % 360;
      else if (["rect", "slot"].includes(e.kind))
        e.angle = ((e.angle || 0) + args[0]) % 360;
      else throw Error("No rotation");
    } else {
      for (const k of segment ? [0, 2] : [0]) {
        v[k] += args[0];
        v[k + 1] += args[1];
      }
    }
    if (op === "copy") items.push(e);
    else items[index] = e;
  }
  // Independent two-point dimensions cannot prove their references survived an edit.
  if (
    op !== "copy" &&
    op !== "offset" &&
    !["horizontal", "vertical", "note"].includes(old.kind)
  ) {
    items.forEach((it, i) => {
      if (["horizontal", "vertical"].includes(it.kind))
        items[i] = { ...it, detached: true };
    });
  }
  return { ...doc, items };
}
export function journal(initial) {
  let current = initial;
  // past começa sem itens. Procure um push para descobrir como a lista cresce.
  const past = [],
    future = [];
  return {
    get undoable() {
      return !!past.length;
    },
    get redoable() {
      return !!future.length;
    },
    write(next) {
      next = parseDraft(next);
      past.push(current);
      if (past.length > 50) past.shift();
      future.length = 0;
      return (current = next);
    },
    step(redo) {
      const [from, to] = redo ? [future, past] : [past, future];
      if (from.length) {
        to.push(current);
        current = from.pop();
      }
      return current;
    },
  };
}
