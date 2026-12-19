import type { NextFunction, Request, Response } from "express";

export function verifySeller(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "seller") {
    res.status(403).json({ success: false, message: "Only sellers can do this" });
    return;
  }
  if (req.user.sellerStatus !== "approved") {
    res.status(403).json({ success: false, message: "Your seller account is waiting for approval" });
    return;
  }
  next();
}

export function verifyShopOpen(req: Request, res: Response, next: NextFunction) {
  if (req.user?.suspended) {
    res.status(403).json({ success: false, message: "Your shop is suspended, so listings cannot be added or changed. Contact us to reopen it." });
    return;
  }
  next();
}
