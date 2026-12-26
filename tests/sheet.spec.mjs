import { test, expect, chromium } from "@playwright/test";
import fs from "node:fs";
test("first angle through controls and file transfer", async ({}, info) => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  const base = "http://127.0.0.1:4321/";
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 360, height: 800 },
    });
    const url = base + "tools/cad/";
    await p.goto(url);
    await expect(p.locator("#file")).toBeHidden();
    const fields = p.locator("#entry input");
    const tap = (id) => p.tap("#" + id);
    const fill = async (v) => {
      for (const [i, n] of v.entries()) await fields.nth(i).fill(String(n));
    };
    // Ao chamar add, o primeiro argumento chega como kind. Siga esse nome até a próxima operação.
    async function add(kind, v, style = "solid") {
      await p.selectOption("#tool", kind);
      await p.selectOption("#style", style);
      await fill(v);
      await p.tap("#entry button");
      await expect(p.locator("#desk output").first()).toContainText("objects");
    }
    await tap("settings");
    await p.fill("#title", "Eixo 01   /   Stepped base");
    await p.fill("#margin", "10");
    await tap("apply");
    await add("rect", [30, 155, 100, 20]);
    const box = await p.locator("#paper g rect").boundingBox();
    const point = (x, y) => [
      box.x + (x * box.width) / 210,
      box.y + box.height - (y * box.height) / 297,
    ];
    await p.selectOption("#tool", "circle");
    await p.touchscreen.tap(...point(80, 165));
    await expect(fields.first()).toHaveValue("80");
    await expect(p.locator("[data-locked=true]")).toBeVisible();
    const c = await p.context().newCDPSession(p);
    const touch = (type, ...xs) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, id) => ({ id, x, y: 300 })),
      });
    await touch("touchStart", 120);
    await touch("touchStart", 120, 240);
    await touch("touchMove", 90, 300);
    await touch("touchEnd");
    await touch("touchStart", 100);
    await touch("touchCancel");
    await expect(fields.first()).toHaveValue("80");
    await expect(fields.nth(1)).toHaveValue("165");
    expect(
      (await p.locator("#paper g rect").boundingBox()).width,
    ).toBeGreaterThan(box.width);
    await tap("cancel");
    await tap("fit");
    await tap("undo");
    for (const v of [
      [30, 155, 130, 155],
      [130, 155, 130, 175],
      [130, 175, 80, 175],
      [80, 175, 80, 190],
      [80, 190, 30, 190],
      [30, 190, 30, 155],
    ])
      await add("line", v);
    await add("rect", [35, 190, 40, 40]);
    await add("rect", [30, 70, 100, 50]);
    await add("line", [80, 70, 80, 120]);
    await add("diameter", [55, 95, 40]);
    await add("diameter", [55, 95, 20]);
    await add("slot", [95, 90, 28, 10]);
    await add("rect", [145, 155, 50, 35]);
    await add("line", [145, 175, 195, 175], "hidden");
    await add("rect", [150, 190, 40, 40]);
    for (const x of [45, 65, 160, 180])
      await add("line", [x, 155, x, 230], "hidden");
    for (const x of [95, 123]) await add("line", [x, 155, x, 175], "hidden");
    for (const x of [165, 175]) await add("line", [x, 155, x, 175], "hidden");
    for (const v of [
      [55, 150, 55, 235],
      [170, 150, 170, 235],
      [55, 68, 55, 122],
      [28, 95, 132, 95],
    ])
      await add("line", v, "center");
    await add("horizontal", [30, 155, 130, 155]);
    await add("vertical", [30, 155, 30, 230]);
    await add("vertical", [30, 70, 30, 120]);
    for (const v of [
      [30, 240, "FRONT"],
      [145, 240, "LEFT"],
      [30, 58, "TOP"],
    ])
      await add("note", v);
    await add("chain", [1, 1, 10, 10]);
    await tap("undo");
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      360,
    );
    const download = async (id, name) => {
      const event = p.waitForEvent("download");
      await tap(id);
      const path = info.outputPath(name);
      await (await event).saveAs(path);
      return path;
    };
    const file = await download("save", "Part.json");
    const draft = JSON.parse(fs.readFileSync(file));
    expect(draft.items.length).toBe(33);
    await download("pdf", "Part.pdf");
    await p.screenshot({ path: info.outputPath("phone.png") });
    await tap("settings");
    await p.selectOption("#orientation", { index: 1 });
    await tap("apply");
    await download("pdf", "Landscape.pdf");
    await tap("undo");
    await tap("lang");
    await expect(p.locator("#save")).toHaveText("Salvar");
    await p.selectOption("#tool", "circle");
    await fill([12, 45, "19,95"]);
    await p.tap("#entry button");
    expect(
      JSON.parse(fs.readFileSync(await download("save", "pt.json"))).items.at(
        -1,
      ).v[2],
    ).toBe(19.95);
    const desktop = await browser.newPage();
    await desktop.goto(base + "pt/tools/cad/");
    await expect(desktop.locator("#save")).toHaveText("Salvar");
    const chooser = desktop.waitForEvent("filechooser");
    await desktop.click("#open");
    await (await chooser).setFiles(file);
    await expect(desktop.locator("#paper text").first()).toHaveText(
      draft.title,
    );
    await desktop.click("#paper", { position: { x: 300, y: 300 } });
    await expect(desktop.locator("#entry input").first()).not.toHaveValue("");
    const heavy = {
      ...draft,
      items: Array.from({ length: 1000 }, (_, i) => ({
        kind: "rect",
        v: [15 + (i % 40) * 4, 32 + Math.floor(i / 40) * 9, 3, 6],
        style: "solid",
      })),
    };
    await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await p.setInputFiles("#file", {
      name: "heavy.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(heavy)),
    });
    await expect(p.locator("#paper path")).toHaveCount(1005);
    await touch("touchStart", 110, 250);
    // timings começa sem itens. Procure um push para descobrir como a lista cresce.
    const timings = [];
    for (let i = 1; i <= 15; i++) {
      const start = Date.now();
      await touch("touchMove", 110 - i, 250 + 3 * i);
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
      timings.push(Date.now() - start);
    }
    await touch("touchEnd");
    console.log(
      "4x CPU pinch dispatch + two frames ms",
      timings.sort((a, b) => a - b),
    );
  } finally {
    await browser.close();
  }
});
