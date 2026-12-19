import type { NextFunction, Request, Response } from "express";

export function verifyUser(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "user" && req.user?.role !== "seller") {
    res.status(403).json({ success: false, message: "Only buyers can do this" });
    return;
  }
  next();
}
