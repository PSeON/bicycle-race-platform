// Takes a screenshot of each address at phone and desktop size, and reports visible problems.
// Usage: node tools/screenshots/takeScreenshots.mjs <output folder> <address>...
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const [folder, ...addresses] = process.argv.slice(2);
if (folder === undefined || addresses.length === 0) {
  console.error("Usage: takeScreenshots.mjs <output folder> <address>...");
  process.exit(1);
}

const sizes = [
  { name: "phone", width: 360, height: 740, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1280, height: 900 },
];

mkdirSync(folder, { recursive: true });
const browser = await puppeteer.launch({ channel: "chrome" });
try {
  for (const address of addresses) {
    for (const { name, ...viewport } of sizes) {
      const page = await browser.newPage();
      const problems = [];
      page.on("console", (message) => {
        if (["error", "warn"].includes(message.type())) {
          problems.push(message.text());
        }
      });
      page.on("pageerror", (error) => problems.push(String(error)));
      await page.setViewport(viewport);
      await page.goto(address, { waitUntil: "networkidle0" });

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (overflow > 0) {
        problems.push(`The page is ${overflow} px wider than the screen.`);
      }

      const path = new URL(address).pathname.replace(/^\/|\/$/g, "");
      const file = `${path.replaceAll("/", "_") || "start"}-${name}.png`;
      await page.screenshot({ path: join(folder, file), fullPage: true });
      console.log([file, ...problems].join("\n  "));
      await page.close();
    }
  }
} finally {
  await browser.close();
}
