import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { apiRouter } from "./routes/api.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api", apiRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  return res.status(500).json({
    message: "Internal server error",
    detail: env.NODE_ENV === "development" ? err.message : undefined,
  });
});

const server = app.listen(env.PORT, () => {
  console.log(`API running on http://localhost:${env.PORT}`);
});

const shutdown = async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
