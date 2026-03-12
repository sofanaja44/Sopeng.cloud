import path from "node:path";
import { chromium } from "playwright";
import { env } from "../config/env.js";

const makeAbsoluteUrl = (url) => new URL(url, env.SCRAPER_BASE_URL).toString();

export const fetchPageHtml = async (url) => {
  const targetUrl = makeAbsoluteUrl(url);
  let browser = null;
  let context = null;

  try {
    if (env.SCRAPER_MODE === "cdp") {
      browser = await chromium.connectOverCDP(env.SCRAPER_CDP_URL);
      context = browser.contexts()[0] || (await browser.newContext({ viewport: { width: 1366, height: 900 } }));
    } else {
      context = await chromium.launchPersistentContext(path.resolve(env.SCRAPER_PROFILE_DIR), {
        channel: "chrome",
        headless: env.SCRAPER_HEADLESS,
        viewport: { width: 1366, height: 900 },
        args: ["--disable-blink-features=AutomationControlled"],
      });
    }

    const page = context.pages()[0] || (await context.newPage());
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 120000 });

    if ((await page.title()).toLowerCase().includes("just a moment")) {
      await page.waitForFunction(
        () => !document.title.toLowerCase().includes("just a moment"),
        undefined,
        { timeout: 120000 }
      );
    }

    await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});

    return {
      url: page.url(),
      title: await page.title(),
      html: await page.content(),
    };
  } finally {
    if (env.SCRAPER_MODE === "cdp") {
      await browser?.close().catch(() => {});
    } else {
      await context?.close().catch(() => {});
    }
  }
};
