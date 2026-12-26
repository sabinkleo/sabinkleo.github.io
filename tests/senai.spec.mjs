import { test, expect, chromium } from "@playwright/test";
import fs from "node:fs";
const exe = { executablePath: process.env.CHROMIUM };
const mobile = {
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
};
const base = "http://127.0.0.1:4321";
// Ao chamar download, o primeiro argumento chega como p. Siga esse nome até a próxima operação.
async function download(p, id, file) {
  const event = p.waitForEvent("download");
  await p.click("#" + id);
  await (await event).saveAs(file);
  return fs.readFileSync(file, "utf8");
}
async function add(p, kind, values, style = "solid") {
  await p.selectOption("#tool", kind);
  await p.selectOption("#style", style);
  for (const [i, value] of values.entries())
    await p.locator("#entry input").nth(i).fill(String(value));
  await p.tap("#entry button");
  await expect(p.locator("section output")).toHaveText(/objects|objetos/);
}
async function object(p, i) {
  await p.tap("#more");
  await p.tap("#objects");
  await p.selectOption("#items", String(i));
  await p.tap("#pick");
}
test("edit and transfer a first-angle stepped bracket from a blank PT sheet", async ({}, info) => {
  test.setTimeout(65000);
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
  const browser = await chromium.launch(exe);
  try {
    const p = await browser.newPage(mobile);
    const tap = (id) => p.tap("#" + id);
    const field = (i) => p.locator("#entry input").nth(i);
    await p.goto(base + "/pt/tools/cad/");
    await expect(p.locator("#save")).toHaveText("Salvar");
    await tap("settings");
    await p.fill("#title", "SUPORTE  07   /   PRIMEIRO DIEDRO   /   REV B");
    await tap("apply");
    await tap("layers");
    await p.fill("#name", "Perfil");
    await tap("use");
    for (const v of [
      [32, 147, 132, 147],
      [132, 147, 132, 177],
      [132, 177, 80, 177],
      [80, 177, 80, 197],
      [40, 197, 32, 197],
      [32, 197, 32, 147],
    ])
      await add(p, "line", v);
    await add(p, "arc", [60, 197, 20, 0, 180]);
    await add(p, "diameter", [49, 169, 20]);
    // O filtro mantém em label os itens que passam pelo teste. O que acontece se nenhum passar?
    const label = p.locator("#paper text").filter({ hasText: /Ø/ });
    await expect(label).toHaveText("Ø20");
    const before = await label.boundingBox();
    await object(p, 7);
    await p.fill("#dx", "3");
    await p.fill("#dy", "2");
    await tap("move");
    expect((await label.boundingBox()).x).toBeGreaterThan(before.x);
    await object(p, 7);
    await tap("values");
    await expect(field(0)).toHaveValue("52");
    await expect(field(1)).toHaveValue("171");
    await field(2).focus();
    await expect(field(2)).toHaveAttribute("inputmode", "decimal");
    await p.setViewportSize({ width: 360, height: 340 });
    await field(2).fill("19,95");
    for (const el of [
      field(2),
      p.locator("#entry button"),
      p.locator("#cancel"),
    ])
      await expect(el).toBeInViewport({ ratio: 1 });
    await p.tap("#entry button");
    await p.setViewportSize(mobile.viewport);
    await expect(label).toHaveText("Ø19,95");
    await tap("undo");
    await expect(label).toHaveText("Ø20");
    await tap("redo");
    await expect(label).toHaveText("Ø19,95");
    for (const i of [0, 6]) {
      await object(p, i);
      await tap("measure");
    }
    await tap("layers");
    await p.fill("#name", "Vistas");
    await tap("create");
    await add(p, "rect", [32, 85, 100, 18]);
    await add(p, "rect", [155, 147, 18, 70]);
    for (const x of [40, 80]) await add(p, "line", [x, 85, x, 103]);
    await add(p, "line", [155, 197, 173, 197]);
    await add(p, "line", [155, 177, 173, 177], "hidden");
    await tap("layers");
    await p.fill("#name", "Eixos");
    await tap("create");
    for (const side of [-1, 1]) {
      const delta = side * 9.975;
      await add(p, "line", [52 + delta, 85, 52 + delta, 103], "hidden");
      await add(p, "line", [155, 171 + delta, 173, 171 + delta], "hidden");
    }
    for (const v of [
      [37, 171, 67, 171],
      [52, 156, 52, 186],
      [52, 82, 52, 106],
      [152, 171, 176, 171],
    ])
      await add(p, "line", v, "center");
    await tap("layers");
    await p.fill("#name", "Notas");
    await tap("create");
    for (const v of [
      [32, 235, "01   FRONTAL"],
      [145, 235, "02   ESQUERDA"],
      [32, 68, "03   SUPERIOR"],
    ])
      await add(p, "note", v);
    await add(p, "vertical", [32, 147, 32, 217]);
    await add(p, "vertical", [32, 85, 32, 103]);
    await expect(p.locator("#tool option[value=vertical]")).toContainText(
      /livre|independente/i,
    );
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      360,
    );
    const save = info.outputPath("Suporte.json");
    const project = JSON.parse(await download(p, "save", save));
    expect(project.items[7].v).toEqual([52, 171, 19.95]);
    await download(p, "pdf", info.outputPath("Suporte.pdf"));
    await tap("more");
    const svg = await download(p, "export", info.outputPath("Suporte.svg"));
    expect(svg).toContain("Ø19,95");
    expect(svg).toContain("stroke-dasharray");
    await tap("more");
    await tap("dxf");
    await expect(p.locator("#panel")).toContainText("cotas");
    await expect(p.locator("#panel")).toContainText("notas");
    await download(p, "downloadDXF", info.outputPath("Suporte.dxf"));
    await p.screenshot({ path: info.outputPath("Suporte.png") });
    const pc = await browser.newPage();
    await pc.goto(base + "/tools/cad/");
    const chooser = pc.waitForEvent("filechooser");
    await pc.click("#open");
    await (await chooser).setFiles(save);
    await expect(pc.locator("#paper")).toContainText("Ø19.95");
    await pc.setInputFiles("#file", {
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"items":['),
    });
    await expect(pc.locator("section output")).toContainText("unchanged");
    expect(
      JSON.parse(await download(pc, "save", info.outputPath("Transfer.json"))),
    ).toEqual(project);
  } finally {
    await browser.close();
  }
});
for (const path of ["/tools/cad/", "/pt/tools/cad/"]) {
  test("offline browser restart " + path, async ({}, info) => {
    const profile = info.outputPath("profile");
    let context;
    try {
      context = await chromium.launchPersistentContext(profile, {
        ...exe,
        ...mobile,
      });
      const p = await context.newPage();
      await p.goto(base + path);
      await expect(p.locator("#deskReady")).toHaveText("✓");
      await add(p, "diameter", [52, 171, "19,95"]);
      const first = await download(p, "save", info.outputPath("first.json"));
      await p.close();
      await context.close();
      context = await chromium.launchPersistentContext(profile, {
        ...exe,
        ...mobile,
        offline: true,
      });
      const q = await context.newPage();
      const response = await q.goto(base + path);
      expect(response.fromServiceWorker()).toBe(true);
      await expect(q.locator("#paper")).toContainText(
        path.startsWith("/pt") ? "Ø19,95" : "Ø19.95",
      );
      expect(
        await download(q, "save", info.outputPath("recovered.json")),
      ).toEqual(first);
      await add(q, "line", [40, 50, 45, 50]);
      await q.tap("#more");
      expect(
        await download(q, "export", info.outputPath("recovered.svg")),
      ).toContain("210mm");
    } finally {
      await context?.close();
      fs.rmSync(profile, { recursive: true, force: true });
    }
  });
}
