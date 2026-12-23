import User from "../models/User.js";
import { verifyToken } from "../config/security.js";

export async function requireAuth(req, res, next) {
  const token = req.cookies?.intech_session;
  if (!token) return res.status(401).json({ error: "Please sign in to continue." });
  let claims;
  try {
    claims = verifyToken(token);
  } catch {
    return res.status(401).json({ error: "Your session is invalid or has expired." });
  }
  const user = await User.findById(claims.sub);
  if (!user) return res.status(401).json({ error: "Your session is no longer valid." });
  req.user = user;
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have permission to perform this action." });
    }
    return next();
  };
}
