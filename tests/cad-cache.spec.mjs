// Simulate a deployment by renaming the built entry module on loopback.
// Same origin and profile across versions. No production cache is accessed.
import { test, expect, chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
test("EN upgrade leaves PT intact and failed refresh preserves the working shell", async () => {
  let revision = 1;
  const entry = readFileSync("dist/tools/cad/index.html", "utf8").match(
    /src="(\/_astro\/Sheet[^"]+\.js)"/,
  )[1];
  const server = createServer(async (req, res) => {
    try {
      let path = req.url;
      const html = ["/tools/cad/", "/pt/tools/cad/"].includes(path);
      if (path.startsWith("/_astro/release-")) path = entry;
      if (revision === 3 && path.endsWith("vl-tokens.css")) {
        res.writeHead(503);
        res.end();
        return;
      }
      // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a src.
      const src = await fetch("http://127.0.0.1:4321" + path);
      res.writeHead(src.status, {
        "Content-Type":
          src.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      if (html)
        res.end(
          (await src.text())
            .replace(entry, "/_astro/release-" + revision + ".js")
            .replace("<html ", '<html data-build="' + revision + '" '),
        );
      else res.end(Buffer.from(await src.arrayBuffer()));
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    const ctx = await browser.newContext();
    // Ao chamar open, o primeiro argumento chega como prefix. Siga esse nome até a próxima operação.
    async function open(prefix, expected, offline = false) {
      const p = await ctx.newPage();
      const response = await p.goto(
        "http://127.0.0.1:" + server.address().port + prefix + "/tools/cad/",
      );
      if (offline) expect(response.fromServiceWorker()).toBe(true);
      await expect(p.locator("html")).toHaveAttribute(
        "data-build",
        String(expected),
      );
      await expect(p.locator("#entry button")).toBeVisible();
      if (!offline)
        await expect(p.locator("#deskReady")).toHaveText(
          expected === 3 ? "!" : "✓",
        );
      await p.close();
    }
    await open("", 1);
    await open("/pt", 1);
    revision = 2;
    await open("", 2);
    revision = 3;
    await open("", 3);
    await ctx.setOffline(true);
    await open("", 2, true);
    await open("/pt", 1, true);
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
});
