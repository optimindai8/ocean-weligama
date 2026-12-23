import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";

const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || "ocean-weligama-super-secure-jwt-secret-2025!";
// Strict absolute admin session lifetime (default 8 hours — never carries over to the next day)
const ADMIN_SESSION_TTL = (process.env.ADMIN_SESSION_TTL || "8h") as jwt.SignOptions["expiresIn"];

// In-memory revocation registry for explicitly signed-out JWT IDs (jti -> expMs)
const revokedTokenIds = new Map<string, number>();

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, expMs] of revokedTokenIds.entries()) {
    if (expMs <= now) {
      revokedTokenIds.delete(jti);
    }
  }
}

export interface AdminPayload {
  id: string;
  email: string;
  role: string;
  jti?: string;
  iat?: number;
  exp?: number;
}

export function signToken(payload: { id: string; email: string; role: string }): string {
  const jti = crypto.randomUUID();
  return jwt.sign({ ...payload, jti }, JWT_SECRET, {
    expiresIn: ADMIN_SESSION_TTL,
    algorithm: "HS256",
  });
}

export function verifyToken(token: string): AdminPayload {
  const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as AdminPayload;
  if (payload.jti) {
    pruneRevokedTokens();
    if (revokedTokenIds.has(payload.jti)) {
      throw new Error("Token has been revoked");
    }
  }
  return payload;
}

export function revokeToken(token: string): void {
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as AdminPayload;
    if (payload.jti) {
      pruneRevokedTokens();
      const expMs = payload.exp ? payload.exp * 1000 : Date.now() + 8 * 60 * 60 * 1000;
      revokedTokenIds.set(payload.jti, expMs);
    }
  } catch {
    // Already expired or invalid — nothing to revoke
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Express middleware to mandate valid admin credentials on a specific route.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing or invalid authentication token" });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Empty token provided" });
    return;
  }

  try {
    const payload = verifyToken(token);
    if (!payload || (payload.role !== "admin" && payload.role !== "super_admin")) {
      res.status(403).json({ error: "Forbidden: Admin privilege required" });
      return;
    }
    (req as Request & { admin: AdminPayload }).admin = payload;
    next();
  } catch (err) {
    res.status(401).json({ error: "Unauthorized: Token is invalid or expired" });
  }
}

/**
 * Fail-safe global middleware that intercepts all incoming requests to admin endpoints.
 * If any request hits an admin path (e.g. /v1/admin/*) except public login, it enforces admin authorization.
 */
export function globalAdminGuard(req: Request, res: Response, next: NextFunction): void {
  const path = req.path || req.originalUrl || "";
  
  // Public admin endpoints allowed without token
  const isPublicAdminRoute = path.includes("/admin/auth/login");

  const isAdminRoute = path.includes("/admin/") || path.includes("/v1/admin");

  if (isAdminRoute && !isPublicAdminRoute) {
    requireAdmin(req, res, next);
    return;
  }

  next();
}
