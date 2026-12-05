import type { Config } from "@netlify/functions";
import { cleanupUploads } from "../../server/media";

export default async () => {
  console.log("cleanup-uploads", await cleanupUploads());
};

export const config: Config = { schedule: "@hourly" };
