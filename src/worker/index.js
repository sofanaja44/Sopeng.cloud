import { prisma } from "../lib/prisma.js";
import { runHomeJob, startScheduler } from "./scheduler.js";

const main = async () => {
  await runHomeJob();
  startScheduler();
};

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

const shutdown = async () => {
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
