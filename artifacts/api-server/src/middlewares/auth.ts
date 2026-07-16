import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const _secret = process.env.SESSION_SECRET;
if (!_secret) {
  throw new Error("SESSION_SECRET environment variable is required but was not set.");
}
const JWT_SECRET: string = _secret;

export interface AuthPayload {
  userId: number;
  role: "admin" | "user";
}

export interface AuthRequest extends Request {
  auth?: AuthPayload;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    req.auth = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== "admin") {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    next();
  });
}

export function signToken(userId: number, role: "admin" | "user"): string {
  return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: "7d" });
}
