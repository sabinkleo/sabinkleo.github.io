// Run with node tests/draft-journey.mjs against the built Astro preview.
import { chromium, expect } from "@playwright/test";
import fs from "node:fs";
const out = (process.env.DRAFT_OUTPUT || "test-results/draft-journey") + "/",
  base = "http://127.0.0.1:4321/",
  profile = fs.mkdtempSync("/tmp/draft-");
fs.mkdirSync(out, { recursive: true });
let c, p, m;
async function start(mobile = true, offline = false, dir = profile) {
  m = mobile;
  c = await chromium.launchPersistentContext(dir, {
    executablePath: process.env.CHROMIUM,
    hasTouch: m,
    isMobile: m,
    viewport: m ? { width: 360, height: 800 } : { width: 1280, height: 900 },
    offline,
  });
  p = c.pages()[0];
  p.setDefaultTimeout(3000);
  p.on("pageerror", console.error);
  await p.goto(
    process.env.DRAFT_FILE || base + (m ? "pt/" : "") + "tools/cad/",
  );
  await expect(p.locator("#save")).toHaveText(m ? "Salvar" : "Save");
}
const tap = (id) => p[m ? "tap" : "click"]("#" + id),
  apply = () => tap("entry button"),
  paper = () => p.locator("#paper");
// Ao chamar add, o primeiro argumento chega como kind. Siga esse nome até a próxima operação.
async function add(kind, v) {
  await p.selectOption("#tool", kind);
  for (const [i, n] of v.entries())
    await p.locator("#entry input").nth(i).fill(String(n));
  await apply();
}
async function pick(i) {
  await tap("more");
  await tap("objects");
  await p.selectOption("#items", String(i));
  await tap("pick");
}
async function save(id, name) {
  const d = p.waitForEvent("download");
  await tap(id);
  await (await d).saveAs(out + name);
}
async function json(name = "check") {
  await save("save", name + ".json");
  return JSON.parse(fs.readFileSync(out + name + ".json"));
}
async function dxf(name) {
  await tap("more");
  await tap("dxf");
  console.log(await p.innerText("dialog"));
  await save("downloadDXF", name + ".dxf");
}
const shot = (name) => p.screenshot({ path: out + name + ".png" });
if (!process.env.DRAFT_FILE) {
  await start();
  await add("rect", [20, 40, 100, 75]);
  await add("circle", [45, "77,5", 20]);
  await add("circle", [95, "77,5", 20]);
  for (const i of [0, 2]) {
    await pick(i);
    await tap("measure");
  }
  await pick(2);
  await tap("values");
  await p.fill("#entry [name=d]", "19,95");
  await apply();
  for (const [op, label] of [
    ["", "19,95"],
    ["undo", "20"],
    ["redo", "19,95"],
  ]) {
    if (op) await tap(op);
    await expect(paper()).toContainText("Ø" + label);
    expect((await json()).items[2].v).toEqual([
      95,
      77.5,
      label === "20" ? 20 : 19.95,
    ]);
  }
  await expect(p.locator("#deskReady")).toHaveText("✓");
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a plate.
  const plate = await json("Plate");
  expect(plate.items.map((i) => i.v)).toEqual([
    [20, 40, 100, 75],
    [45, 77.5, 20],
    [95, 77.5, 19.95],
  ]);
  expect(plate.items.map((i) => i.measure)).toEqual([true, false, true]);
  for (const t of ["100", "75"])
    await expect(
      p.locator("#paper text").filter({ hasText: new RegExp("^" + t + "$") }),
    ).toHaveCount(1);
  await shot("Plate");
  await save("pdf", "Plate.pdf");
  await dxf("Plate");
  await c.close();
  await start(true, true);
  expect(await json()).toEqual(plate);
  await c.close();
  console.log("cold offline OK");
  await start(false, false, "");
  const f = p.waitForEvent("filechooser");
  await tap("open");
  await (await f).setFiles(out + "Plate.json");
  await expect(paper()).toContainText("Ø19.95");
  expect(await json()).toEqual(plate);
  await c.close();
  console.log("fresh EN OK");
}
async function point(x, y) {
  const b = await p.locator("#paper g rect").first().boundingBox();
  const args = [
    b.x + ((35 + x) * b.width) / 210,
    b.y + ((297 - 55 - y) * b.height) / 297,
  ];
  if (m) await p.touchscreen.tap(...args);
  else await p.mouse.click(...args);
}
async function stage(i, op, x, y, d) {
  if (i === 0) {
    await tap("select");
    await point(50, 10);
    await tap("select");
  } else await pick(i);
  await tap(op);
  if (d !== undefined) await p.fill("#entry input", d);
  await point(x, y);
}
async function check(i, op, x, y, d, label, expected) {
  const before = await json();
  const preview = p.locator("[data-preview]");
  await stage(i, op, x, y, d);
  await expect(preview).toHaveAttribute(
    "stroke",
    op === "trim" ? "#d02246" : "#007b69",
  );
  await shot(label + (m ? "" : "-desktop"));
  if (m) {
    const session = await c.newCDPSession(p);
    for (const [type, xs] of [
      ["touchStart", [130, 210]],
      ["touchMove", [100, 240]],
      ["touchEnd", []],
    ])
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x) => ({ x, y: 300 })),
      });
    await tap("fit");
    await expect(preview).toHaveAttribute(
      "stroke",
      op === "trim" ? "#d02246" : "#007b69",
    );
  }
  expect(await json()).toEqual(before);
  await tap("cancel");
  await expect(preview).toHaveCount(0);
  expect(await json()).toEqual(before);
  await stage(i, op, x, y, d);
  await apply();
  const after = await json();
  expect(after.items.map((e) => e.v)).toEqual(expected);
  await tap("undo");
  expect(await json()).toEqual(before);
  await tap("redo");
  expect(await json()).toEqual(after);
  console.log(label, "OK");
}
const line = [0, 10, 100, 10],
  a = [25, 0, 25, 30],
  b = [75, 0, 75, 30],
  rect = [0, 45, 100, 75];
for (const mobile of process.env.DRAFT_FILE ? [true] : [true, false]) {
  await start(mobile, !!process.env.DRAFT_FILE, "");
  await add("line", line);
  const before = await json();
  await stage(0, "trim", 50, 10);
  await expect(p.locator("#entry button")).toBeDisabled();
  expect(await json()).toEqual(before);
  await tap("cancel");
  await add("line", a);
  await check(0, "trim", 10, 10, undefined, "End", [[25, 10, 100, 10], a]);
  await tap("undo");
  await add("line", b);
  const split = [[0, 10, 25, 10], [75, 10, 100, 10], a, b];
  await check(0, "trim", 50, 10, undefined, "Trim", split);
  if (m) {
    await json("Trim");
    await dxf("Trim");
  }
  await tap("more");
  await tap("new");
  await add("line", line);
  const lines = [line, [0, 15, 100, 15]];
  await check(0, "offset", 50, 24, "5", "Parallel", lines);
  await add("rect", rect);
  const orig = await json();
  await stage(2, "offset", 50, 80, "40");
  await expect(p.locator("#entry button")).toBeDisabled();
  expect(await json()).toEqual(orig);
  await tap("cancel");
  await check(2, "offset", 50, 80, "2,5", "Offset", [
    ...lines,
    rect,
    [2.5, 47.5, 95, 70],
  ]);
  const name = mobile ? "Edits" : "Desktop";
  const result = await json(name);
  await dxf(name);
  await p.reload();
  expect(await json()).toEqual(result);
  await c.close();
}
