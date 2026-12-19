import type { NextFunction, Request, Response } from "express";

export function verifyAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ success: false, message: "Only admins can do this" });
    return;
  }
  next();
}
