import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";
import { fetchPageHtml } from "../scraper/browser.js";
import { parseAnimeDetailPage, parseEpisodePage, parseHomePage } from "../scraper/parser.js";

const upsertAnime = async (animeInput) => {
  const { genres = [], ...anime } = animeInput;

  const upserted = await prisma.anime.upsert({
    where: { slug: anime.slug },
    update: anime,
    create: anime,
  });

  if (genres.length > 0) {
    await prisma.animeGenre.deleteMany({ where: { animeId: upserted.id } });

    for (const genre of genres) {
      const g = await prisma.genre.upsert({
        where: { slug: genre.slug },
        update: { name: genre.name },
        create: genre,
      });

      await prisma.animeGenre.create({
        data: {
          animeId: upserted.id,
          genreId: g.id,
        },
      });
    }
  }

  return upserted;
};

export const syncHome = async () => {
  const { html } = await fetchPageHtml(env.SCRAPER_BASE_URL);
  const parsed = parseHomePage(html, env.SCRAPER_BASE_URL);

  await prisma.$transaction(async (tx) => {
    await tx.homeSectionItem.deleteMany({});

    for (const section of parsed.sections) {
      for (const item of section.items) {
        const anime = await tx.anime.upsert({
          where: { slug: item.slug },
          update: {
            externalId: item.externalId,
            title: item.title,
            posterUrl: item.posterUrl,
            sourceUrl: item.url,
            type: item.type,
          },
          create: {
            externalId: item.externalId,
            slug: item.slug,
            title: item.title,
            posterUrl: item.posterUrl,
            sourceUrl: item.url,
            type: item.type,
          },
        });

        await tx.homeSectionItem.create({
          data: {
            section: section.title,
            position: item.position,
            viewAllUrl: section.viewAllUrl,
            animeId: anime.id,
          },
        });
      }
    }
  });

  return {
    sections: parsed.sections.map((s) => ({ section: s.title, items: s.items.length })),
  };
};

export const syncAnimeDetail = async (animeUrl) => {
  const { html, url } = await fetchPageHtml(animeUrl);
  const parsed = parseAnimeDetailPage(html, env.SCRAPER_BASE_URL, url);
  const anime = await upsertAnime(parsed.anime);

  for (const episode of parsed.episodes) {
    await prisma.episode.upsert({
      where: { watchPageUrl: episode.watchPageUrl },
      update: {
        animeId: anime.id,
        title: episode.title,
        number: episode.number,
      },
      create: {
        animeId: anime.id,
        title: episode.title,
        number: episode.number,
        watchPageUrl: episode.watchPageUrl,
      },
    });
  }

  return {
    anime: anime.slug,
    episodeCount: parsed.episodes.length,
  };
};

export const syncEpisodeLinks = async (episodeUrl) => {
  const { html, url } = await fetchPageHtml(episodeUrl);
  const episode = await prisma.episode.findUnique({ where: { watchPageUrl: url } });

  if (!episode) {
    throw new Error("Episode belum ada di database. Sync detail anime dulu.");
  }

  const parsed = parseEpisodePage(html, env.SCRAPER_BASE_URL);

  await prisma.$transaction(async (tx) => {
    await tx.streamLink.deleteMany({ where: { episodeId: episode.id } });
    await tx.downloadLink.deleteMany({ where: { episodeId: episode.id } });

    if (parsed.streams.length > 0) {
      await tx.streamLink.createMany({
        data: parsed.streams.map((s) => ({
          episodeId: episode.id,
          provider: s.provider,
          quality: s.quality,
          url: s.url,
        })),
      });
    }

    if (parsed.downloads.length > 0) {
      await tx.downloadLink.createMany({
        data: parsed.downloads.map((d) => ({
          episodeId: episode.id,
          provider: d.provider,
          quality: d.quality,
          url: d.url,
        })),
      });
    }
  });

  return {
    episodeId: episode.id,
    streamCount: parsed.streams.length,
    downloadCount: parsed.downloads.length,
  };
};
