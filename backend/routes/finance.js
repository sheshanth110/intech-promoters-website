import { Router } from "express";
import { z } from "zod";
import Transaction from "../models/Transaction.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(180),
  amount: z.coerce.number().positive(),
  date: z.coerce.date(),
  project: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal("")),
  reference: z.string().max(80).default(""),
});

router.use(requireAuth, requireRole("admin"));
router.get("/", async (_req, res) => {
  const transactions = await Transaction.find().populate("project", "name").sort({ date: -1 }).lean();
  return res.json(transactions);
});
router.post("/", validate(transactionSchema), async (req, res) => {
  const input = { ...req.body };
  if (!input.project) delete input.project;
  const transaction = await Transaction.create(input);
  return res.status(201).json(transaction);
});
router.patch("/:id", validate(transactionSchema.partial()), async (req, res) => {
  const transaction = await Transaction.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!transaction) return res.status(404).json({ error: "Transaction not found." });
  return res.json(transaction);
});
router.delete("/:id", async (req, res) => {
  const transaction = await Transaction.findByIdAndDelete(req.params.id);
  if (!transaction) return res.status(404).json({ error: "Transaction not found." });
  return res.json({ message: "Transaction deleted." });
});

export default router;
