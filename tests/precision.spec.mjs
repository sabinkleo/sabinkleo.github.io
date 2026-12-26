import { test, expect, chromium } from "@playwright/test";
import fs from "node:fs";
import { plateParts } from "../src/draft/plate.mjs";
const url = "http://127.0.0.1:4321/tools/cad/";
const exe = { executablePath: process.env.CHROMIUM };
const phone = {
  ...exe,
  isMobile: true,
  hasTouch: true,
  viewport: { width: 360, height: 800 },
};
const state = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("vertice.draft.v3")));
const values = async (p) => (await state(p)).items.map((e) => e.v);
const size = [0, 0, 120, 75, 12, 15, 15],
  original = [0, 0, 100, 75, 10, 15, 15];
const holes = [
  [15, 15, 12],
  [105, 15, 12],
  [15, 60, 12],
  [105, 60, 12],
];
const fill = (p, k, n) => p.fill("#entry [name=" + k + "]", String(n));
const apply = "#entry button";
async function point(p, x, y) {
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a b.
  const b = await p
    .locator("#paper")
    .evaluate((svg) =>
      svg.querySelector("g rect").getBoundingClientRect().toJSON(),
    );
  const {
    origin: [u, v],
  } = await state(p);
  return [
    b.x + ((x + u) * b.width) / 210,
    b.y + ((297 - y - v) * b.height) / 297,
  ];
}
// Ao chamar draw, o primeiro argumento chega como p. Siga esse nome até a próxima operação.
async function draw(p, mobile) {
  expect(await state(p)).toBeNull();
  const confirm = () => (mobile ? p.tap(apply) : p.keyboard.press("Enter"));
  await p.selectOption("#tool", "plate");
  for (const [k, n] of Object.entries({
    x: 0,
    y: 0,
    w: 100,
    h: 75,
    d: 10,
    i: 15,
    j: 15,
  }))
    await fill(p, k, n);
  await expect(p.locator("[data-preview]")).toBeVisible();
  await confirm();
  expect(await values(p)).toEqual([original]);
  const targets = await p
    .locator("#entry input,#entry button,#cancel,#tool,#select")
    .evaluateAll((nodes) =>
      nodes.map((n) => {
        const { x, y, width, height } = n.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  for (const [x, y, w, h] of targets) {
    expect(Math.min(w, h)).toBeGreaterThanOrEqual(44);
    if (mobile) {
      expect(x + w).toBeLessThanOrEqual(360);
      expect(y + h).toBeLessThanOrEqual(800);
      expect(y + h / 2).toBeGreaterThan(533);
    }
  }
}
async function resize(p, mobile, info) {
  const save = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: info.outputPath(name + ".png") });
  };
  await save("Before");
  await fill(p, "w", "120,0");
  await fill(p, "d", "12.0");
  await expect(p.locator("[data-preview]")).toContainText("4 × Ø12");
  expect(await values(p)).toEqual([original]);
  await save("Preview");
  if (mobile) await p.tap(apply);
  else await p.keyboard.press("Enter");
  expect(await values(p)).toEqual([size]);
  const item = (await state(p)).items[0];
  expect(
    plateParts(item)
      .slice(1)
      .map((e) => e.v),
  ).toEqual(holes);
  await save("Resized");
}
test("blank mobile plate, validation, cold offline exports and fresh editable transfer", async ({}, info) => {
  const profile = info.outputPath("profile");
  let c;
  // errors começa sem itens. Procure um push para descobrir como a lista cresce.
  const errors = [];
  try {
    c = await chromium.launchPersistentContext(profile, phone);
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await draw(p, true);
    await resize(p, true, info);
    for (const [n, msg] of [
      [65, "Margins cross"],
      [4, "hole radius"],
      [54, "overlap"],
    ]) {
      await fill(p, "i", n);
      await p.tap(apply);
      await expect(p.locator("section output")).toContainText(msg);
      expect(await values(p)).toEqual([size]);
      await expect(p.locator("#paper")).toContainText("4 × Ø12");
    }
    await p.tap("#undo");
    expect(await values(p)).toEqual([original]);
    await p.tap("#redo");
    expect(await values(p)).toEqual([size]);
    await expect(p.locator("#deskReady")).toHaveText("✓");
    await c.close();
    c = await chromium.launchPersistentContext(profile, {
      ...phone,
      offline: true,
    });
    const q = await c.newPage();
    const response = await q.goto(url);
    expect(response.fromServiceWorker()).toBe(true);
    await expect(q.locator("#paper")).toContainText("4 × Ø12");
    expect(await values(q)).toEqual([size]);
    async function download(id, ext) {
      const ev = q.waitForEvent("download");
      await q.tap("#" + id);
      const path = info.outputPath("Plate-120x75." + ext);
      await (await ev).saveAs(path);
      return path;
    }
    const file = await download("save", "json");
    expect(JSON.parse(fs.readFileSync(file))).toEqual(await state(q));
    await download("pdf", "pdf");
    await q.tap("#more");
    await q.tap("#dxf");
    await download("downloadDXF", "dxf");
    await c.close();
    c = await chromium.launchPersistentContext("", phone);
    const fresh = await c.newPage();
    await fresh.goto(url.replace("/tools", "/pt/tools"));
    expect(await state(fresh)).toBeNull();
    await fresh.setInputFiles("#file", file);
    await expect(fresh.locator("#paper")).toContainText("4 × Ø12");
    await fresh.tap("#select");
    await fresh.touchscreen.tap(...(await point(fresh, 111, 60)));
    await expect(fresh.locator("#entry [name=w]")).toHaveValue("120");
    await fill(fresh, "w", "125,5");
    await fresh.setViewportSize({ width: 360, height: 340 });
    for (const sel of ["#paper", "#entry [name=i]", apply, "#cancel"])
      await expect(fresh.locator(sel)).toBeInViewport({ ratio: 1 });
    await fresh.tap(apply);
    const updated = (await state(fresh)).items[0];
    expect(plateParts(updated)[2].v).toEqual([110.5, 15, 12]);
    await expect(fresh.locator("#paper")).toContainText("125,5");
    expect(errors).toEqual([]);
  } finally {
    await c?.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
});
for (const mobile of [true, false])
  test(
    "precision edits " + (mobile ? "touch" : "mouse and keyboard"),
    async ({}, info) => {
      const browser = await chromium.launch(exe);
      try {
        const p = await browser.newPage(
          mobile ? phone : { viewport: { width: 1280, height: 800 } },
        );
        const tap = (s) => (mobile ? p.tap(s) : p.click(s));
        const confirm = () => (mobile ? tap(apply) : p.keyboard.press("Enter"));
        const undo = () =>
          mobile ? tap("#undo") : p.keyboard.press("Control+z");
        const redo = () =>
          mobile ? tap("#redo") : p.keyboard.press("Control+y");
        const stage = async (i, op) => {
          await tap("#more");
          await tap("#objects");
          await p.selectOption("#items", String(i));
          await tap("#pick");
          await tap("#" + op);
        };
        const add = async (kind, values) => {
          await p.selectOption("#tool", kind);
          for (const [i, n] of values.entries())
            await p.locator("#entry input").nth(i).fill(String(n));
          await confirm();
        };
        await p.goto(url);
        if (!mobile) {
          await draw(p, false);
          await resize(p, false, info);
          await undo();
          expect(await values(p)).toEqual([original]);
          await redo();
          expect(await values(p)).toEqual([size]);
          await p.keyboard.press("v");
          await p.mouse.click(...(await point(p, 0, 35)));
          await p.keyboard.press("Backspace");
          expect(await values(p)).toEqual([]);
          await undo();
          await p.keyboard.press("Control+Shift+z");
          expect(await values(p)).toEqual([]);
          await tap("#more");
          await tap("#new");
        }
        await add("circle", [40, 40, 40]);
        await add("chain", [0, 40, 80, 40]);
        const initial = await state(p);
        await stage(0, "trim");
        const pos = await point(p, 40, 60);
        if (mobile) await p.touchscreen.tap(...pos);
        else await p.mouse.move(...pos);
        await expect(p.locator("[data-preview]")).toHaveAttribute(
          "stroke",
          "#d02246",
        );
        await confirm();
        expect((await state(p)).items[0].kind).toBe("arc");
        expect(await values(p)).toEqual([
          [40, 40, 20, 180, 180],
          [0, 40, 80, 40],
        ]);
        await stage(0, "offset");
        await fill(p, "distance", 20);
        const inside = await point(p, 40, 30);
        if (mobile) await p.touchscreen.tap(...inside);
        else await p.mouse.click(...inside);
        await expect(p.locator(apply)).toBeDisabled();
        await fill(p, "distance", "2,5");
        await confirm();
        expect((await values(p))[2]).toEqual([40, 40, 17.5, 180, 180]);
        await undo();
        await undo();
        expect(await state(p)).toEqual(initial);
        await stage(0, "delta");
        await fill(p, "dx", 50);
        await fill(p, "dy", 5);
        await fill(p, "count", 2);
        await expect(p.locator("[data-preview] path")).toHaveCount(4);
        await confirm();
        expect((await values(p)).slice(2)).toEqual([
          [90, 45, 40],
          [140, 50, 40],
        ]);
        const before = await state(p);
        await stage(0, "values");
        await tap("#select");
        await tap("#seeds summary");
        await p.check("#hole2-0");
        await tap("#pattern");
        for (const [k, n] of Object.entries({
          spacingX: "45,5",
          spacingY: 60,
          countX: 2,
          countY: 2,
        }))
          await fill(p, k, n);
        expect(await state(p)).toEqual(before);
        await expect(p.locator("[data-preview] path")).toHaveCount(12);
        await confirm();
        expect((await values(p)).length).toBe(10);
        await undo();
        expect(await state(p)).toEqual(before);
        await redo();
        expect((await values(p)).length).toBe(10);
      } finally {
        await browser.close();
      }
    },
  );
test("DXF import requires a unit choice and separate confirmation", async () => {
  const b = await chromium.launch(exe);
  try {
    const p = await b.newPage(phone);
    await p.goto(url);
    await draw(p, true);
    const initial = await state(p);
    const upload = (code) =>
      p.setInputFiles("#file", {
        name: "Preview.dxf",
        mimeType: "application/dxf",
        buffer: Buffer.from(
          [
            0,
            "SECTION",
            2,
            "HEADER",
            9,
            "$INSUNITS",
            70,
            code,
            0,
            "ENDSEC",
            0,
            "SECTION",
            2,
            "ENTITIES",
            0,
            "LINE",
            10,
            0,
            20,
            0,
            11,
            3,
            21,
            2,
            0,
            "CIRCLE",
            10,
            1,
            20,
            1,
            40,
            0.25,
            0,
            "TEXT",
            1,
            "<img src=x>",
            0,
            "SPLINE",
            0,
            "ENDSEC",
            0,
            "EOF",
          ].join("\r\n"),
        ),
      });
    await upload(1);
    await expect(p.locator("#conversion")).toContainText("1 in = 25.4 mm");
    await expect(p.locator("#bounds")).toContainText("(76.2 / 50.8)");
    await expect(p.locator("#skipped")).toContainText("TEXT × 1 · SPLINE × 1");
    await expect(p.locator("#counts")).toContainText("LINE × 1 · CIRCLE × 1");
    expect(await state(p)).toEqual(initial);
    await p.tap("#close");
    await upload(0);
    await expect(p.locator("#sourceUnit")).toHaveValue("");
    await expect(p.locator("#replaceDXF")).toHaveCount(0);
    await p.selectOption("#sourceUnit", "5");
    await expect(p.locator("#bounds")).toContainText("(30 / 20)");
    expect(await state(p)).toEqual(initial);
    await p.tap("#replaceDXF");
    expect(await values(p)).toEqual([
      [0, 0, 30, 20],
      [10, 10, 5],
    ]);
    await p.tap("#undo");
    expect(await state(p)).toEqual(initial);
  } finally {
    await b.close();
  }
});
test("intersection marker, joined offset and explicit whole deletion", async () => {
  const b = await chromium.launch(exe);
  try {
    const p = await b.newPage(phone);
    await p.goto(url);
    for (const [kind, v] of [
      ["chain", [0, 40, 80, 40]],
      ["chain", [80, 40, 80, 80]],
      ["line", [25, 0, 25, 100]],
    ]) {
      await p.selectOption("#tool", kind);
      for (const [i, n] of v.entries())
        await p.locator("#entry input").nth(i).fill(String(n));
      await p.tap(apply);
    }
    const original = await state(p);
    await p.selectOption("#tool", "circle");
    await p.touchscreen.tap(...(await point(p, 25, 40)));
    await expect(p.locator("[data-snap=intersection]")).toBeVisible();
    await p.tap("#modes");
    await p.uncheck("#intersection");
    await p.tap("#close");
    await p.touchscreen.tap(...(await point(p, 25, 40)));
    await expect(p.locator("[data-snap=intersection]")).toHaveCount(0);
    const pick = async (i, op) => {
      await p.tap("#more");
      await p.tap("#objects");
      await p.selectOption("#items", String(i));
      await p.tap("#pick");
      await p.tap(op);
    };
    await pick(2, "#polar summary");
    await p.fill("#length", "30,5");
    await p.fill("#bearing", "0");
    await p.tap("#setPolar");
    expect((await values(p))[2]).toEqual([25, 0, 55.5, 0]);
    await p.tap("#undo");
    expect(await state(p)).toEqual(original);
    await pick(0, "#offset");
    await fill(p, "distance", "2,5");
    await p.touchscreen.tap(...(await point(p, 45, 55)));
    await expect(p.locator("[data-preview] path")).toHaveCount(2);
    await p.tap(apply);
    expect((await values(p)).slice(-2)).toEqual([
      [0, 42.5, 77.5, 42.5],
      [77.5, 42.5, 77.5, 80],
    ]);
    await p.tap("#undo");
    expect(await state(p)).toEqual(original);
    await pick(1, "#trim");
    await p.touchscreen.tap(...(await point(p, 80, 60)));
    await expect(p.locator("#whole")).toBeVisible();
    expect(await state(p)).toEqual(original);
    await p.tap("#whole");
    expect((await values(p)).length).toBe(2);
    await p.tap("#undo");
    expect(await state(p)).toEqual(original);
  } finally {
    await b.close();
  }
});
