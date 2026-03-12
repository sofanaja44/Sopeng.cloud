import { load } from "cheerio";
import { cleanText, toSlug } from "../utils/text.js";

const toAbsoluteUrl = (href, baseUrl) => {
  if (!href) return "";
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href;
  }
};

const parseAnimeUrl = (url) => {
  const match = url.match(/\/anime\/(\d+)\/([^/?#]+)/);
  return {
    externalId: match?.[1] ? Number(match[1]) : null,
    slug: match?.[2] || toSlug(url),
  };
};

export const parseHomePage = (html, baseUrl) => {
  const $ = load(html);
  const sections = $(".trending__product")
    .map((_, sectionNode) => {
      const section = $(sectionNode);
      const sectionTitle = cleanText(section.find(".section-title h4").first().text());
      const viewAllUrl = toAbsoluteUrl(section.find(".btn__all a").first().attr("href") || "", baseUrl);

      const items = section
        .find(".product__item")
        .map((index, itemNode) => {
          const item = $(itemNode);
          const titleAnchor = item.find(".product__item__text h5 a").first();
          const animeUrl = toAbsoluteUrl(titleAnchor.attr("href") || item.find("a[href*='/anime/']").first().attr("href") || "", baseUrl);
          const parsedUrl = parseAnimeUrl(animeUrl);

          return {
            position: index,
            section: sectionTitle,
            viewAllUrl,
            title: cleanText(titleAnchor.text()),
            url: animeUrl,
            ...parsedUrl,
            posterUrl: item.find(".product__item__pic").first().attr("data-setbg") || null,
            episodeInfo: cleanText(item.find(".ep span").first().text()) || null,
            type: cleanText(item.find(".product__item__text ul li").first().text()) || null,
          };
        })
        .get();

      return {
        title: sectionTitle,
        viewAllUrl,
        items,
      };
    })
    .get();

  return { sections };
};

export const parseAnimeDetailPage = (html, baseUrl, sourceUrl) => {
  const $ = load(html);

  const title =
    cleanText($(".anime__details__title h3").first().text()) ||
    cleanText($("h1").first().text()) ||
    cleanText($("meta[property='og:title']").attr("content")) ||
    cleanText($("title").text());

  const synopsis =
    cleanText($(".anime__details__text p").first().text()) ||
    cleanText($("meta[name='description']").attr("content")) ||
    null;

  const ratingText =
    cleanText($(".rating .score").first().text()) ||
    cleanText($(".anime__details__rating .rating").first().text()) ||
    cleanText($(".ep .actual-anime").first().text());
  const rating = ratingText ? Number((ratingText.match(/[0-9]+(?:\.[0-9]+)?/) || [])[0]) || null : null;

  const infoMap = new Map();
  $(".anime__details__text ul li").each((_, li) => {
    const raw = cleanText($(li).text());
    const [k, ...rest] = raw.split(":");
    if (!k || rest.length === 0) return;
    infoMap.set(k.toLowerCase(), cleanText(rest.join(":")));
  });

  const genres = $("a[href*='/properties/genre/']")
    .map((_, a) => ({
      name: cleanText($(a).text()),
      slug: toSlug(cleanText($(a).text())),
    }))
    .get();

  const episodeLinks = $("a[href*='/episode/']")
    .map((_, a) => {
      const href = toAbsoluteUrl($(a).attr("href") || "", baseUrl);
      if (!href.includes("/anime/")) return null;
      const episodeText = cleanText($(a).text());
      const number = (episodeText.match(/\d+(?:\.\d+)?/) || [])[0] || null;
      return {
        watchPageUrl: href,
        title: episodeText || null,
        number,
      };
    })
    .get()
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.watchPageUrl === v.watchPageUrl) === i);

  const parsed = parseAnimeUrl(sourceUrl);
  const bannerUrl =
    $(".anime__details__pic").first().attr("data-setbg") ||
    $("meta[property='og:image']").attr("content") ||
    null;

  return {
    anime: {
      externalId: parsed.externalId,
      slug: parsed.slug,
      title,
      synopsis,
      rating,
      status: infoMap.get("status") || null,
      type: infoMap.get("tipe") || infoMap.get("type") || null,
      season: infoMap.get("musim") || infoMap.get("season") || null,
      studio: infoMap.get("studio") || null,
      country: infoMap.get("negara") || infoMap.get("country") || null,
      sourceUrl,
      bannerUrl,
      posterUrl: bannerUrl,
      genres,
    },
    episodes: episodeLinks,
  };
};

export const parseEpisodePage = (html, baseUrl) => {
  const $ = load(html);

  const anchors = $("a[href]")
    .map((_, a) => {
      const href = toAbsoluteUrl($(a).attr("href") || "", baseUrl);
      const text = cleanText($(a).text());
      if (!href || href.startsWith("javascript:")) return null;
      return { href, text };
    })
    .get()
    .filter(Boolean);

  const iframes = $("iframe[src]")
    .map((_, frame) => toAbsoluteUrl($(frame).attr("src") || "", baseUrl))
    .get()
    .filter(Boolean)
    .map((href) => ({ href, text: "iframe" }));

  const allLinks = [...anchors, ...iframes].filter(
    (v, i, arr) => arr.findIndex((x) => x.href === v.href) === i
  );

  const toProvider = (href) => {
    try {
      return new URL(href).hostname;
    } catch {
      return null;
    }
  };

  const toQuality = (text) => (text.match(/(360|480|720|1080|2160)p?/i) || [])[0] || null;

  const downloads = allLinks
    .filter(({ text, href }) => /download|mega|zippy|gdrive|mirror/i.test(`${text} ${href}`))
    .map(({ href, text }) => ({
      provider: toProvider(href),
      quality: toQuality(text),
      url: href,
    }));

  const streams = allLinks
    .filter(({ text, href }) => /watch|nonton|stream|iframe|player/i.test(`${text} ${href}`))
    .map(({ href, text }) => ({
      provider: toProvider(href),
      quality: toQuality(text),
      url: href,
    }));

  return {
    downloads: downloads.filter((v, i, arr) => arr.findIndex((x) => x.url === v.url) === i),
    streams: streams.filter((v, i, arr) => arr.findIndex((x) => x.url === v.url) === i),
  };
};
