import { test, expect, chromium } from "@playwright/test";
test("touch drafting, pinch, native transfer and mouse editing", async () => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    const url = "http://127.0.0.1:4321/tools/cad/plate/";
    const p = await browser.newPage({
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true,
    });
    await p.goto(url);
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      360,
    );
    const field = (i) => p.locator("form input").nth(i);
    await p.tap("#sheet");
    for (const [i, v] of ["0", "0", "100", "50"].entries())
      await field(i).fill(v);
    await p.tap("form button");
    await expect(p.locator("#sheet text").first()).toHaveText("100 mm");
    await p.tap("#hole");
    const box = await p.locator("[data-plate]").boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await p.touchscreen.tap(x + 60, y);
    await expect(field(0)).not.toHaveValue("50");
    await p.touchscreen.tap(x + 8, y + 5);
    await expect(p.locator("[data-snap]")).toBeVisible();
    await expect(p.locator("#status")).toContainText("Center snap");
    await field(2).fill("20");
    const c = await p.context().newCDPSession(p);
    const touch = (type, ...xs) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, id) => ({ x, y, id })),
      });
    await touch("touchStart", 120);
    await touch("touchStart", 120, 240);
    await touch("touchMove", 100, 300);
    await touch("touchEnd");
    const moved = await p.locator("[data-plate]").boundingBox();
    expect(moved.width).toBeGreaterThan(box.width);
    expect(moved.x + moved.width / 2).toBeGreaterThan(x + 10);
    await touch("touchStart", 85);
    await touch("touchCancel");
    await expect(field(0)).toHaveValue("50");
    await expect(field(1)).toHaveValue("25");
    await expect(p.locator("[data-hole]")).toHaveCount(0);
    await p.tap("form button");
    expect(
      Number(await p.locator("[data-hole]").getAttribute("r")),
    ).toBeCloseTo(
      Number(await p.locator("[data-plate]").getAttribute("width")) / 10,
    );
    await p.tap("#undo");
    await expect(p.locator("[data-hole]")).toHaveCount(0);
    await p.tap("#hole");
    await p.tap("form button");
    const download = p.waitForEvent("download");
    await p.tap("#save");
    const file = await (await download).path();
    expect(
      JSON.parse(
        await (await import("node:fs/promises")).readFile(file, "utf8"),
      ),
    ).toEqual({
      version: 1,
      plate: { x: 0, y: 0, w: 100, h: 50 },
      hole: { x: 50, y: 25, d: 20 },
    });
    const desktop = await browser.newPage();
    await desktop.goto(url);
    const chooser = desktop.waitForEvent("filechooser");
    await desktop.click("#open");
    await (await chooser).setFiles(file);
    await expect(desktop.locator("[data-hole]")).toBeVisible();
    await desktop.click("#hole");
    await desktop.click("#sheet", { position: { x: 220, y: 120 } });
    await expect(desktop.locator("form input").first()).not.toHaveValue("50");
    await desktop.click("#rect");
    await desktop.locator("form input").nth(2).fill("125");
    await desktop.click("form button");
    await expect(desktop.locator("#sheet text").first()).toHaveText("125 mm");
    await desktop.setInputFiles("#file", {
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await expect(desktop.locator("#status")).toContainText("unchanged");
    await expect(desktop.locator("[data-plate]")).toBeVisible();
  } finally {
    await browser.close();
  }
});
