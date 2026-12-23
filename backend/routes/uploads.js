import { Router } from "express";
import path from "node:path";
import multer from "multer";
import mongoose from "mongoose";
import Project from "../models/Project.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { hasCloudinaryConfig, uploadAsset, deleteAsset } from "../utils/cloudinary.js";

const router = Router();
const imageTypes = new Map([["image/jpeg", [".jpg", ".jpeg"]], ["image/png", [".png"]], ["image/webp", [".webp"]]]);
const documentTypes = new Map([
  ["application/pdf", [".pdf"]],
  ["application/msword", [".doc"]],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", [".docx"]],
  ["application/vnd.ms-excel", [".xls"]],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", [".xlsx"]],
  ["text/csv", [".csv"]],
]);
function configuredUpload(types, errorMessage) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
      const extensions = types.get(file.mimetype);
      if (!extensions?.includes(path.extname(file.originalname).toLowerCase())) return callback(new Error(errorMessage));
      return callback(null, true);
    },
  });
}
const imageUpload = configuredUpload(imageTypes, "Upload a JPG, PNG or WebP image.");
const documentUpload = configuredUpload(documentTypes, "Upload a PDF, DOC, DOCX, XLS, XLSX or CSV document.");

router.post("/", requireAuth, requireRole("admin", "staff"), (req, res, next) => {
  if (!hasCloudinaryConfig()) return res.status(503).json({ error: "Image storage is not configured. Set the Cloudinary environment variables." });
  return imageUpload.single("image")(req, res, next);
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });
  const result = await uploadAsset(req.file.buffer, req.file.mimetype, req.file.originalname, "image");
  return res.status(201).json({ ...result, name: req.file.originalname });
});

router.post("/document", requireAuth, requireRole("admin", "staff"), (req, res, next) => {
  if (!hasCloudinaryConfig()) return res.status(503).json({ error: "Document storage is not configured. Set the Cloudinary environment variables." });
  return documentUpload.single("file")(req, res, next);
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a document to upload." });
  if (!mongoose.isValidObjectId(req.body.projectId)) return res.status(400).json({ error: "Save the project before attaching documents." });
  const project = await Project.findById(req.body.projectId);
  if (!project) return res.status(404).json({ error: "Project not found." });
  const uploaded = await uploadAsset(req.file.buffer, req.file.mimetype, req.file.originalname, "raw", "authenticated");
  project.documents.push({ name: req.file.originalname, publicId: uploaded.publicId, mimetype: req.file.mimetype });
  try {
    await project.save();
  } catch (error) {
    try {
      const cleanup = await deleteAsset(uploaded.publicId, "raw", "authenticated");
      if (cleanup.result !== "ok") throw new Error("Cloudinary did not confirm cleanup.");
    } catch (cleanupError) {
      console.error("Could not remove an unattached Cloudinary document:", cleanupError.message);
    }
    throw error;
  }
  return res.status(201).json(project.documents[project.documents.length - 1].toObject());
});

export default router;
