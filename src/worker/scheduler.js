import cron from "node-cron";
import { env } from "../config/env.js";
import { syncHome } from "../services/syncService.js";

let homeRunning = false;

const runHomeJob = async () => {
  if (homeRunning) {
    console.log("[scheduler] home sync skipped, previous run still active");
    return;
  }

  homeRunning = true;
  console.log("[scheduler] home sync started");

  try {
    const result = await syncHome();
    console.log("[scheduler] home sync done", result);
  } catch (error) {
    console.error("[scheduler] home sync failed", error.message);
  } finally {
    homeRunning = false;
  }
};

export const startScheduler = () => {
  cron.schedule(env.SYNC_HOME_CRON, runHomeJob);
  console.log(`[scheduler] home job registered: ${env.SYNC_HOME_CRON}`);
};

export { runHomeJob };
