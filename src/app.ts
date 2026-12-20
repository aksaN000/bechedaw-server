import cors from "cors";
import express from "express";
import { clientOrigins } from "./config/env.js";
import { databaseMiddleware } from "./middleware/databaseMiddleware.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { analyticsRoutes } from "./module/analytics/route.js";
import { assistantRoutes } from "./module/assistant/route.js";
import { categoryRoutes } from "./module/category/route.js";
import { listingRoutes } from "./module/listing/route.js";
import { notificationRoutes } from "./module/notification/route.js";
import { orderRoutes } from "./module/order/route.js";
import { paymentRoutes } from "./module/payment/route.js";
import { reviewRoutes } from "./module/review/route.js";
import { uploadRoutes } from "./module/upload/route.js";
import { applicationRoutes } from "./module/sellerApplication/route.js";
import { userRoutes } from "./module/user/route.js";

const app = express();
app.set("trust proxy", 1);

app.use(cors({ origin: clientOrigins(), maxAge: 86400 }));
app.use("/uploads", uploadRoutes);
app.use(
  express.json({
    limit: "200kb",
    verify: (req, _res, buffer) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buffer;
    },
  }),
);

app.get("/", (_req, res) => {
  res.json({ success: true, message: "Bechedaw API is running", data: null });
});

app.use(databaseMiddleware);
app.use("/analytics", analyticsRoutes);
app.use("/assistant", assistantRoutes);
app.use("/categories", categoryRoutes);
app.use("/listings", listingRoutes);
app.use("/notifications", notificationRoutes);
app.use("/orders", orderRoutes);
app.use("/payments", paymentRoutes);
app.use("/reviews", reviewRoutes);
app.use("/users", userRoutes);
app.use("/seller-applications", applicationRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
