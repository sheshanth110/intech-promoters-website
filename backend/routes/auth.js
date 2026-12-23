import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import { cookieOptions, signToken } from "../config/security.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const loginSchema = z.object({
  email: z.string().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});
const userSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  role: z.enum(["admin", "staff", "client"]),
});

router.post("/login", validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  res.cookie("intech_session", signToken(user.id), cookieOptions());
  return res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.post("/logout", (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = cookieOptions();
  res.clearCookie("intech_session", clearOptions);
  return res.json({ message: "Signed out." });
});

router.get("/me", requireAuth, (req, res) => {
  const { id, name, email, role } = req.user;
  return res.json({ user: { id, name, email, role } });
});

router.post("/setup", async (req, res) => {
  const setupKey = process.env.SETUP_KEY;
  if (!setupKey || setupKey.length < 24 || req.get("x-setup-key") !== setupKey) {
    return res.status(403).json({ error: "Initial administrator setup is not authorized." });
  }
  if (await User.exists({})) return res.status(409).json({ error: "An administrator account has already been created." });
  const parsed = userSchema.safeParse({ ...req.body, role: "admin" });
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid account details." });
  const { name, email, password } = parsed.data;
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: "admin" });
  res.cookie("intech_session", signToken(user.id), cookieOptions());
  return res.status(201).json({ user: { id: user.id, name, email, role: user.role } });
});

router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  const users = await User.find().select("name email role createdAt").sort({ createdAt: -1 }).lean();
  return res.json(users);
});

router.post("/users", requireAuth, requireRole("admin"), validate(userSchema), async (req, res) => {
  const { name, email, password, role } = req.body;
  const existing = await User.exists({ email });
  if (existing) return res.status(409).json({ error: "An account with this email already exists." });
  const user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, 12) });
  return res.status(201).json({ id: user.id, name, email, role });
});

export default router;
