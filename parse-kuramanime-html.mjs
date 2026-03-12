import { readFile, writeFile } from "node:fs/promises";
import { load } from "cheerio";

const inputHtmlPath = process.argv[2] || "kuramanime.html";
const outputJsonPath = process.argv[3] || "kuramanime.parsed.json";

const clean = (value) => (value || "").replace(/\s+/g, " ").trim();

const absoluteUrl = (href, baseUrl) => {
  if (!href) return "";
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return href;
  }
};

const html = await readFile(inputHtmlPath, "utf8");
const $ = load(html);
const baseUrl = $("input#appUrl").val() || "https://v17.kuramanime.ink";

const scrapeProductCard = (itemNode) => {
  const item = $(itemNode);
  const titleAnchor = item.find(".product__item__text h5 a").first();
  const cardAnchor = item.find("a[href*='/anime/']").first();

  return {
    title: clean(titleAnchor.text()),
    url: absoluteUrl(titleAnchor.attr("href") || cardAnchor.attr("href") || "", baseUrl),
    poster: item.find(".product__item__pic").first().attr("data-setbg") || "",
    episodeInfo: clean(item.find(".ep span").first().text()),
    tags: item
      .find(".product__item__text ul li")
      .map((_, node) => clean($(node).text()))
      .get()
      .filter(Boolean),
    pinIcons: item
      .find(".pin li i")
      .map((_, node) => clean($(node).attr("class")))
      .get()
      .filter(Boolean),
  };
};

const sections = $(".trending__product")
  .map((_, sectionNode) => {
    const section = $(sectionNode);
    const title = clean(section.find(".section-title h4").first().text());
    const viewAllUrl = absoluteUrl(section.find(".btn__all a.primary-btn").first().attr("href") || "", baseUrl);
    const items = section
      .find(".product__item")
      .map((__, itemNode) => scrapeProductCard(itemNode))
      .get();

    return { title, viewAllUrl, itemsCount: items.length, items };
  })
  .get();

const topViewedThisSeason = $("#topAnimesSection > a")
  .map((_, anchorNode) => {
    const anchor = $(anchorNode);
    const item = anchor.find(".product__sidebar__view__item").first();
    return {
      title: clean(item.find("h5").first().text()),
      url: absoluteUrl(anchor.attr("href") || "", baseUrl),
      poster: item.attr("data-setbg") || "",
      score: clean(item.find(".ep span").first().text()),
    };
  })
  .get();

const latestEpisodeComments = $(".product__sidebar__comment__item")
  .map((_, itemNode) => {
    const item = $(itemNode);
    const titleAnchor = item.find(".comment__info a").first();
    const metaSpans = item
      .find(".comment__info span")
      .map((__, node) => clean($(node).text()))
      .get();

    return {
      title: clean(item.find(".comment__info h5").first().text()),
      url: absoluteUrl(titleAnchor.attr("href") || "", baseUrl),
      episode: metaSpans[0] || "",
      activity: metaSpans[1] || "",
      tags: item
        .find(".product__sidebar__comment__item__text ul li")
        .map((__, node) => clean($(node).text()))
        .get()
        .filter(Boolean),
    };
  })
  .get();

const result = {
  sourceHtml: inputHtmlPath,
  page: {
    title: clean($("title").text()),
    url: clean($("input#currentUrl").val() || baseUrl),
  },
  sections,
  topViewedThisSeason,
  latestEpisodeComments,
  parsedAt: new Date().toISOString(),
};

await writeFile(outputJsonPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");

console.log(`Parsed: ${inputHtmlPath}`);
console.log(`Saved JSON: ${outputJsonPath}`);
console.log(`Sections: ${sections.length}`);
console.log(`Top viewed: ${topViewedThisSeason.length}`);
console.log(`Latest comments: ${latestEpisodeComments.length}`);
