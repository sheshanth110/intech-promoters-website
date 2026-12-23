import { Router } from "express";
import { z } from "zod";
import CompanyProfile from "../models/CompanyProfile.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const defaultStats = [
  { label: "Years in business", value: "" },
  { label: "Projects delivered", value: "" },
  { label: "Client testimonials", value: "" },
  { label: "Service areas", value: "" },
];
const profileSchema = z.object({
  stats: z.array(z.object({
    label: z.string().trim().min(2).max(60),
    value: z.string().trim().max(40),
  })).length(4),
});

router.get("/", async (_req, res) => {
  const profile = await CompanyProfile.findOne({ key: "company" }).lean();
  return res.json({ stats: profile?.stats || defaultStats });
});

router.put("/", requireAuth, requireRole("admin"), validate(profileSchema), async (req, res) => {
  const profile = await CompanyProfile.findOneAndUpdate(
    { key: "company" },
    { $set: { stats: req.body.stats }, $setOnInsert: { key: "company" } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return res.json({ stats: profile.stats });
});

export default router;
