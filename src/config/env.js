import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  SCRAPER_MODE: z.enum(["cdp", "launch"]).default("cdp"),
  SCRAPER_BASE_URL: z.string().url().default("https://v17.kuramanime.ink"),
  SCRAPER_CDP_URL: z.string().url().default("http://127.0.0.1:9222"),
  SCRAPER_PROFILE_DIR: z.string().default(".pw-profile-kuramanime"),
  SCRAPER_HEADLESS: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  SYNC_HOME_CRON: z.string().default("*/30 * * * *"),
});

export const env = envSchema.parse(process.env);
