import { Router } from "express";
import { z } from "zod";
import Project from "../models/Project.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { hasCloudinaryConfig, privateDocumentUrl, deleteAsset } from "../utils/cloudinary.js";
import path from "node:path";

const router = Router();
const projectSchema = z.object({
  name: z.string().trim().min(2).max(140),
  location: z.string().trim().min(2).max(160),
  type: z.string().trim().min(2).max(80),
  status: z.enum(["Planning", "In progress", "On hold", "Completed"]).default("Planning"),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  startDate: z.coerce.date().optional(),
  targetDate: z.coerce.date().optional(),
  budget: z.coerce.number().min(0).default(0),
  client: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal("")),
  description: z.string().max(2000).default(""),
  image: z.string().url().max(600).refine((value) => new URL(value).protocol === "https:", "Project images must use HTTPS.").optional().or(z.literal("")),
  documents: z.array(z.object({
    name: z.string().trim().min(1).max(180),
    publicId: z.string().max(240),
    mimetype: z.string().max(120),
  })).max(30).default([]),
  isPublic: z.boolean().default(false),
  milestones: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    dueDate: z.coerce.date().optional(),
    completed: z.boolean().default(false),
  })).max(40).default([]),
});

router.get("/public", async (_req, res) => {
  const rows = await Project.find({ isPublic: true, status: "Completed" })
    .select("name location type image description targetDate")
    .sort({ targetDate: -1 })
    .limit(12)
    .lean();
  return res.json(rows);
});

router.use(requireAuth);
router.get("/:id/documents/:documentId", async (req, res) => {
  const projectFilter = { _id: req.params.id };
  if (req.user.role === "client") projectFilter.client = req.user._id;
  const project = await Project.findOne(projectFilter).select("documents").lean();
  const document = project?.documents.find((item) => item._id.toString() === req.params.documentId);
  if (!document) return res.status(404).json({ error: "Project document not found." });
  if (!hasCloudinaryConfig()) return res.status(503).json({ error: "Private document storage is not configured." });
  const format = path.extname(document.name).slice(1).toLowerCase();
  const url = privateDocumentUrl(document.publicId, format);
  res.setHeader("Cache-Control", "private, no-store");
  return res.redirect(302, url);
});
router.get("/", async (req, res) => {
  const filter = req.user.role === "client" ? { client: req.user._id } : {};
  const projects = await Project.find(filter).populate("client", "name email").sort({ updatedAt: -1 }).lean();
  return res.json(projects);
});

router.post("/", requireRole("admin", "staff"), validate(projectSchema), async (req, res) => {
  const input = { ...req.body };
  if (!input.client) delete input.client;
  const project = await Project.create(input);
  return res.status(201).json(project);
});

router.patch("/:id", requireRole("admin", "staff"), validate(projectSchema.partial()), async (req, res) => {
  const updates = { ...req.body };
  if (updates.client === "") delete updates.client;
  const project = await Project.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!project) return res.status(404).json({ error: "Project not found." });
  return res.json(project);
});

router.delete("/:id/documents/:documentId", requireRole("admin", "staff"), async (req, res) => {
  if (!hasCloudinaryConfig()) return res.status(503).json({ error: "Private document storage is not configured." });
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ error: "Project not found." });
  const document = project.documents.id(req.params.documentId);
  if (!document) return res.status(404).json({ error: "Project document not found." });
  const result = await deleteAsset(document.publicId, "raw", "authenticated");
  if (result.result !== "ok") return res.status(502).json({ error: "Cloudinary did not confirm document deletion." });
  document.deleteOne();
  await project.save();
  return res.json({ message: "Project document deleted." });
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) return res.status(404).json({ error: "Project not found." });
  return res.json({ message: "Project deleted." });
});

export default router;
