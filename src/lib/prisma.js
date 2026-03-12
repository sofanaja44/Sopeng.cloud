import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

const dbUrl = new URL(env.DATABASE_URL);

const adapter = new PrismaMariaDb({
  host: dbUrl.hostname,
  port: Number(dbUrl.port || "3306"),
  user: decodeURIComponent(dbUrl.username || "root"),
  password: decodeURIComponent(dbUrl.password || ""),
  database: decodeURIComponent(dbUrl.pathname.replace(/^\//, "") || ""),
});

export const prisma = new PrismaClient({ adapter });
