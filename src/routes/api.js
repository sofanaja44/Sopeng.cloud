import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { syncAnimeDetail, syncEpisodeLinks, syncHome } from "../services/syncService.js";

export const apiRouter = Router();

apiRouter.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, service: "kuramanime-api" });
});

apiRouter.get("/home", async (_req, res) => {
  const rows = await prisma.homeSectionItem.findMany({
    orderBy: [{ section: "asc" }, { position: "asc" }],
    include: {
      anime: true,
    },
  });

  const grouped = rows.reduce((acc, row) => {
    if (!acc[row.section]) {
      acc[row.section] = {
        title: row.section,
        viewAllUrl: row.viewAllUrl,
        items: [],
      };
    }
    acc[row.section].items.push(row.anime);
    return acc;
  }, {});

  res.json({ sections: Object.values(grouped) });
});

apiRouter.get("/anime", async (req, res) => {
  const q = (req.query.q || "").toString().trim();
  const animes = await prisma.anime.findMany({
    where: q
      ? {
          OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }],
        }
      : undefined,
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: {
      genres: { include: { genre: true } },
    },
  });

  res.json({ data: animes });
});

apiRouter.get("/anime/:slug", async (req, res) => {
  const anime = await prisma.anime.findUnique({
    where: { slug: req.params.slug },
    include: {
      genres: { include: { genre: true } },
      episodes: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!anime) {
    return res.status(404).json({ message: "Anime tidak ditemukan" });
  }

  return res.json({ data: anime });
});

apiRouter.get("/anime/:slug/episodes", async (req, res) => {
  const anime = await prisma.anime.findUnique({ where: { slug: req.params.slug } });
  if (!anime) {
    return res.status(404).json({ message: "Anime tidak ditemukan" });
  }

  const episodes = await prisma.episode.findMany({
    where: { animeId: anime.id },
    orderBy: { createdAt: "desc" },
  });

  return res.json({ data: episodes });
});

apiRouter.get("/episodes/:id/links", async (req, res) => {
  const episodeId = Number(req.params.id);
  if (!episodeId) {
    return res.status(400).json({ message: "ID episode tidak valid" });
  }

  const episode = await prisma.episode.findUnique({
    where: { id: episodeId },
    include: {
      streams: true,
      downloads: true,
    },
  });

  if (!episode) {
    return res.status(404).json({ message: "Episode tidak ditemukan" });
  }

  return res.json({ data: episode });
});

apiRouter.post("/sync/home", async (_req, res) => {
  const result = await syncHome();
  res.json({ ok: true, result });
});

apiRouter.post("/sync/anime", async (req, res) => {
  const animeUrl = req.body?.url;
  if (!animeUrl) {
    return res.status(400).json({ message: "Body url wajib diisi" });
  }
  const result = await syncAnimeDetail(animeUrl);
  return res.json({ ok: true, result });
});

apiRouter.post("/sync/episode", async (req, res) => {
  const episodeUrl = req.body?.url;
  if (!episodeUrl) {
    return res.status(400).json({ message: "Body url wajib diisi" });
  }
  const result = await syncEpisodeLinks(episodeUrl);
  return res.json({ ok: true, result });
});
