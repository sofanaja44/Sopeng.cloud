import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const isHeadless = args.includes("--headless");
const cdpArg = args.find((arg) => arg.startsWith("--cdp="));
const cdpUrl = cdpArg ? cdpArg.split("=")[1] : null;
const targetUrl = args.find((arg) => !arg.startsWith("--")) || "https://v17.kuramanime.ink/";
const outputHtml = "kuramanime.html";
const outputPng = "kuramanime.png";
const outputJson = "kuramanime.json";
const profileDir = path.resolve(".pw-profile-kuramanime");

console.log(`Opening ${targetUrl}`);
console.log(
  cdpUrl
    ? `Mode: connect to manual Chrome via CDP (${cdpUrl})`
    : `Mode: ${isHeadless ? "headless" : "headed (recommended for Cloudflare)"}`
);

let browser = null;
let context = null;

if (cdpUrl) {
  browser = await chromium.connectOverCDP(cdpUrl);
  context = browser.contexts()[0] || (await browser.newContext({ viewport: { width: 1366, height: 900 } }));
} else {
  context = await chromium.launchPersistentContext(profileDir, {
    channel: "chrome",
    headless: isHeadless,
    viewport: { width: 1366, height: 900 },
    args: ["--disable-blink-features=AutomationControlled"],
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  });
}

const page = context.pages()[0] || (await context.newPage());

const scrapePageData = async () =>
  page.evaluate(() => {
    const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
    const absoluteUrl = (href) => {
      if (!href) return "";
      try {
        return new URL(href, location.origin).href;
      } catch {
        return href;
      }
    };

    const scrapeProductCard = (item) => {
      const titleAnchor = item.querySelector(".product__item__text h5 a");
      const cardAnchor = item.querySelector("a[href*='/anime/']");
      const picture = item.querySelector(".product__item__pic");
      const episodeInfo = clean(item.querySelector(".ep span")?.textContent);
      const tags = Array.from(item.querySelectorAll(".product__item__text ul li"))
        .map((node) => clean(node.textContent))
        .filter(Boolean);
      const pinIcons = Array.from(item.querySelectorAll(".pin li i"))
        .map((node) => clean(node.className))
        .filter(Boolean);

      return {
        title: clean(titleAnchor?.textContent),
        url: absoluteUrl(titleAnchor?.getAttribute("href") || cardAnchor?.getAttribute("href") || ""),
        poster: picture?.getAttribute("data-setbg") || "",
        episodeInfo,
        tags,
        pinIcons,
      };
    };

    const sections = Array.from(document.querySelectorAll(".trending__product")).map((section) => {
      const title = clean(section.querySelector(".section-title h4")?.textContent);
      const viewAllUrl = absoluteUrl(section.querySelector(".btn__all a.primary-btn")?.getAttribute("href") || "");
      const items = Array.from(section.querySelectorAll(".product__item")).map(scrapeProductCard);
      return { title, viewAllUrl, itemsCount: items.length, items };
    });

    const topViewedItems = Array.from(document.querySelectorAll("#topAnimesSection > a")).map((anchor) => {
      const item = anchor.querySelector(".product__sidebar__view__item");
      return {
        title: clean(item?.querySelector("h5")?.textContent),
        url: absoluteUrl(anchor.getAttribute("href") || ""),
        poster: item?.getAttribute("data-setbg") || "",
        score: clean(item?.querySelector(".ep span")?.textContent),
      };
    });

    const latestEpisodeComments = Array.from(document.querySelectorAll(".product__sidebar__comment__item")).map((item) => {
      const titleAnchor = item.querySelector(".comment__info a");
      const metaSpans = Array.from(item.querySelectorAll(".comment__info span")).map((node) => clean(node.textContent));
      return {
        title: clean(item.querySelector(".comment__info h5")?.textContent),
        url: absoluteUrl(titleAnchor?.getAttribute("href") || ""),
        episode: metaSpans[0] || "",
        activity: metaSpans[1] || "",
        tags: Array.from(item.querySelectorAll(".product__sidebar__comment__item__text ul li"))
          .map((node) => clean(node.textContent))
          .filter(Boolean),
      };
    });

    return {
      page: {
        title: document.title,
        url: location.href,
      },
      sections,
      topViewedThisSeason: topViewedItems,
      latestEpisodeComments,
      scrapedAt: new Date().toISOString(),
    };
  });

try {
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 120000 });

  const titleNow = await page.title();
  console.log(`Initial title: ${titleNow}`);

  if (titleNow.toLowerCase().includes("just a moment")) {
    console.log("Cloudflare challenge detected. Waiting up to 3 minutes...");
    await page
      .waitForFunction(
        () => !document.title.toLowerCase().includes("just a moment"),
        undefined,
        { timeout: 180000 }
      )
      .catch(() => {
        console.log("Challenge did not clear within timeout.");
      });
  }

  await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});

  const finalTitle = await page.title();
  const finalUrl = page.url();
  const html = await page.content();
  const parsedData = await scrapePageData();

  await writeFile(outputHtml, html, "utf8");
  await page.screenshot({ path: outputPng, fullPage: true });
  await writeFile(outputJson, `${JSON.stringify(parsedData, null, 2)}\n`, "utf8");

  console.log("Done.");
  console.log(`Final URL: ${finalUrl}`);
  console.log(`Final title: ${finalTitle}`);
  console.log(`Saved HTML: ${outputHtml}`);
  console.log(`Saved screenshot: ${outputPng}`);
  console.log(`Saved JSON: ${outputJson}`);
} finally {
  if (cdpUrl) {
    console.log("CDP session finished (Chrome tetap terbuka).");
  } else {
    await context.close();
  }
}
