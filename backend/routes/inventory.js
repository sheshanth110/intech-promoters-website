import { Router } from "express";
import { z } from "zod";
import InventoryItem from "../models/InventoryItem.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const itemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().min(0),
  unit: z.string().trim().min(1).max(30),
  reorderLevel: z.coerce.number().min(0).default(0),
  unitCost: z.coerce.number().min(0).default(0),
  supplier: z.string().max(120).default(""),
  location: z.string().max(120).default(""),
});

router.use(requireAuth, requireRole("admin", "staff"));
router.get("/", async (_req, res) => res.json(await InventoryItem.find().sort({ name: 1 }).lean()));
router.post("/", validate(itemSchema), async (req, res) => {
  const item = await InventoryItem.create(req.body);
  return res.status(201).json(item);
});
router.patch("/:id", validate(itemSchema.partial()), async (req, res) => {
  const item = await InventoryItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ error: "Inventory item not found." });
  return res.json(item);
});
router.delete("/:id", requireRole("admin"), async (req, res) => {
  const item = await InventoryItem.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ error: "Inventory item not found." });
  return res.json({ message: "Inventory item deleted." });
});

export default router;
