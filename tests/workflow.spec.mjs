import { test, expect, chromium } from "@playwright/test";
import fs from "node:fs";
test("two mobile projects, editable transfer and offline reload", async ({}, info) => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    const standalone = process.env.DRAFT_FILE;
    const url = standalone || "http://127.0.0.1:4321/tools/cad/";
    const p = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 360, height: 800 },
      offline: !!standalone,
    });
    // errors começa sem itens. Procure um push para descobrir como a lista cresce.
    const errors = [];
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        !r.url().startsWith("http://127.0.0.1:4321/")
      )
        errors.push(r.url());
    });
    await p.goto(url);
    const tap = (id) => p.tap("#" + id);
    const inputs = p.locator("#entry input");
    const add = async (kind, values) => {
      await p.selectOption("#tool", kind);
      for (const [i, v] of values.entries())
        await inputs.nth(i).fill(String(v));
      await p.tap("#entry button");
      await expect(p.locator("section output")).toContainText("objects");
    };
    const save = async (id, name) => {
      const event = p.waitForEvent("download");
      await tap(id);
      const file = info.outputPath(name);
      await (await event).saveAs(file);
      return file;
    };
    const json = async (name) =>
      JSON.parse(fs.readFileSync(await save("save", name + ".json")));
    const pick = async (i) => {
      await tap("more");
      await tap("objects");
      await p.selectOption("#items", String(i));
      await tap("pick");
    };
    await tap("settings");
    await p.check("#guides");
    await tap("apply");
    await expect(p.locator("#paper")).toContainText("LEFT");
    await tap("settings");
    await p.uncheck("#guides");
    await tap("apply");
    await tap("more");
    await p.check("#auto");
    await tap("prefs");
    await add("rect", [0, 0, 100, 50]);
    const box = await p.locator("#paper g rect").first().boundingBox();
    const point = (x, y) => [
      box.x + ((35 + x) * box.width) / 210,
      box.y + ((297 - 55 - y) * box.height) / 297,
    ];
    await p.selectOption("#tool", "circle");
    await p.touchscreen.tap(...point(51, 25));
    await expect(p.locator("[data-locked=true]")).toBeVisible();
    await expect(inputs.nth(0)).toHaveValue("50");
    await expect(inputs.nth(1)).toHaveValue("25");
    await inputs.nth(2).fill("20");
    await p.tap("#entry button");
    await expect(p.locator("#paper")).toContainText("Ø20");
    await tap("select");
    await p.touchscreen.tap(...point(60, 25));
    await expect(inputs.nth(2)).toHaveValue("20");
    await inputs.nth(2).fill("19,95");
    await p.tap("#entry button");
    await expect(p.locator("#paper")).toContainText("Ø19.95");
    await tap("undo");
    await expect(p.locator("#paper")).toContainText("Ø20");
    await tap("redo");
    await expect(p.locator("#paper")).toContainText("Ø19.95");
    await tap("undo");
    const plate = await json("Plate");
    expect(plate.items.map((i) => i.v)).toEqual([
      [0, 0, 100, 50],
      [50, 25, 20],
    ]);
    await save("pdf", "Plate.pdf");
    for (const buffer of [
      Buffer.from('{"version":3}'),
      Buffer.alloc(4194305),
    ]) {
      await p.setInputFiles("#file", {
        name: "bad.json",
        mimeType: "application/json",
        buffer,
      });
      await expect(p.locator("section output")).toContainText("unchanged");
      await expect(p.locator("#paper")).toContainText("Ø20");
    }
    if (!standalone) await expect(p.locator("#deskReady")).toHaveText("✓");
    await p.context().setOffline(true);
    await p.reload();
    await expect(p.locator("#paper")).toContainText("Ø20");
    expect(await json("Reload")).toEqual(plate);
    await tap("more");
    await tap("new");
    await tap("layers");
    await p.fill("#name", "Profile");
    await tap("create");
    for (const v of [
      [30, 60, 124, 60],
      [124, 60, 124, 88],
      [124, 88, 78, 88],
      [78, 88, 78, 110],
      [38, 110, 30, 110],
      [30, 110, 30, 60],
    ])
      await add("line", v);
    await add("arc", [58, 110, 20, 0, 180]);
    await add("diameter", [46, 76, 16]);
    await pick(0);
    await tap("measure");
    await pick(6);
    await tap("measure");
    await pick(7);
    await p.fill("#dx", "3.25");
    await p.fill("#dy", "1.5");
    await tap("move");
    await pick(7);
    await p.fill("#dx", "10");
    await tap("copy");
    await pick(8);
    await tap("delete");
    await pick(0);
    await p.fill("#degrees", "90");
    await tap("rotate");
    expect((await json("Rotated")).items[0].v).toEqual([30, 60, 30, 154]);
    await tap("undo");
    await tap("layers");
    await p.uncheck("#visible");
    await tap("use");
    await expect(p.locator("#paper")).not.toContainText("Ø16");
    await tap("layers");
    await p.check("#visible");
    await p.check("#locked");
    await tap("use");
    await tap("more");
    await tap("objects");
    expect(await p.locator("#items option:disabled").count()).toBe(8);
    await tap("close");
    await tap("cancel");
    await tap("layers");
    await p.uncheck("#locked");
    await tap("use");
    const bracket = await json("Bracket");
    expect(bracket.items[7].v).toEqual([49.25, 77.5, 16]);
    expect(bracket.items[6].v).toEqual([58, 110, 20, 0, 180]);
    await save("pdf", "Bracket.pdf");
    await tap("more");
    const svg = fs.readFileSync(await save("export", "Bracket.svg"), "utf8");
    expect(svg).toContain("210mm");
    expect(svg).toContain("Ø16");
    await tap("lang");
    await expect(p.locator("#save")).toHaveText("Salvar");
    await p.screenshot({ path: info.outputPath("Mobile.png") });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      360,
    );
    const pc = await browser.newPage({ offline: !!standalone });
    await pc.goto(standalone || "http://127.0.0.1:4321/pt/tools/cad/");
    for (const [name, expected] of [
      ["Bracket", bracket],
      ["Plate", plate],
    ]) {
      const chooser = pc.waitForEvent("filechooser");
      await pc.click("#open");
      await (await chooser).setFiles(info.outputPath(name + ".json"));
      await expect(pc.locator("#paper")).toContainText(
        name === "Plate" ? "Ø20" : "Ø16",
      );
      const event = pc.waitForEvent("download");
      await pc.click("#save");
      expect(JSON.parse(fs.readFileSync(await (await event).path()))).toEqual(
        expected,
      );
    }
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});
