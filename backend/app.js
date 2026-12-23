import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { getHealth } from "./controllers/healthController.js";
import authRoutes from "./routes/auth.js";
import projectRoutes from "./routes/projects.js";
import inventoryRoutes from "./routes/inventory.js";
import financeRoutes from "./routes/finance.js";
import leadRoutes from "./routes/leads.js";
import uploadRoutes from "./routes/uploads.js";
import companyRoutes from "./routes/company.js";

function isLocalDevelopmentOrigin(origin) {
  if (process.env.NODE_ENV === "production") return false;

  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }

  if (url.protocol !== "http:" || url.port !== "5173") return false;
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname.endsWith(".localhost")) return true;

  const octets = url.hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
  return octets[0] === 10
    || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
    || (octets[0] === 192 && octets[1] === 168);
}

export function createApp() {
  const app = express();
  const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin.replace(/\/$/, "")) || isLocalDevelopmentOrigin(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS."));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));
  app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false }));
  app.use("/api/auth/setup", rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false }));
  app.get("/", (_req, res) => res.json({ service: "INTECH PROMOTERS API", health: "/health" }));
  app.get("/health", getHealth);
  app.use("/api/auth", authRoutes);
  app.use("/api/projects", projectRoutes);
  app.use("/api/inventory", inventoryRoutes);
  app.use("/api/finance", financeRoutes);
  app.use("/api/company", companyRoutes);
  app.use("/api", leadRoutes);
  app.use("/api/uploads", uploadRoutes);
  app.use((_req, res) => res.status(404).json({ error: "The requested endpoint was not found." }));
  app.use((error, _req, res, _next) => {
    if (error?.name === "ZodError") return res.status(400).json({ error: error.issues[0]?.message || "Invalid request." });
    if (error?.name === "ValidationError") return res.status(400).json({ error: Object.values(error.errors).map((item) => item.message).join(" ") });
    if (error?.name === "CastError") return res.status(400).json({ error: "Invalid record identifier." });
    if (error?.status === 400 && error?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must contain valid JSON." });
    if (error?.code === 11000) return res.status(409).json({ error: "A record with that value already exists." });
    if (error?.name === "MulterError") return res.status(400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Uploaded file exceeds the 15 MB size limit." : "Invalid file upload." });
    if (error?.message?.startsWith("Upload a JPG") || error?.message?.startsWith("Upload a PDF")) return res.status(400).json({ error: error.message });
    if (error?.message === "Origin is not allowed by CORS.") return res.status(403).json({ error: error.message });
    console.error("Unhandled API error:", error);
    return res.status(500).json({ error: "The request could not be completed. Please try again." });
  });
  return app;
}
