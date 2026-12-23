import "dotenv/config";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";

const port = Number(process.env.PORT || 4000);

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
  if (!process.env.SETUP_KEY || process.env.SETUP_KEY.length < 24) throw new Error("SETUP_KEY must be at least 24 characters.");
  if (process.env.NODE_ENV === "production" && !process.env.FRONTEND_ORIGIN) throw new Error("FRONTEND_ORIGIN is required in production.");
  await connectDatabase();
  const app = createApp();
  app.listen(port, () => console.log(`INTECH PROMOTERS API listening on ${port}`));
} catch (error) {
  console.error("API startup failed:", error.message);
  process.exitCode = 1;
}
