import express from "express";
import colors from "colors";
import dotenv from "dotenv";
import morgan from "morgan";
import cors from "cors";
import Razorpay from "razorpay";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

import ConnectDb from "./config/ConnectDb.js";
import authRoutes from "./routes/authRoute.js";
import categoryRoutes from "./routes/categoryRoute.js";
import bikeRoutes from "./routes/bikeRoute.js";
import orderRoutes from "./routes/orderRoute.js";
import paymentRoute from "./routes/paymentRoute.js";
import reviewRoutes from "./routes/reviewRoute.js";
import contactRoutes from "./routes/contactRoutes.js";

ConnectDb();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/public", express.static(path.join(__dirname, "public")));
app.use(morgan("dev"));

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/category", categoryRoutes);
app.use("/api/v1/bike", bikeRoutes);
app.use("/api/v1/order", orderRoutes);
app.use("/api/v1", paymentRoute);
app.use("/api/v1/review", reviewRoutes);
app.use("/api/v1/contact", contactRoutes);

app.get("/", (req, res) => {
  res.send({ message: "Welcome to this website" });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(
    `Server running on mode ${process.env.DEV_MODE || "development"} on ${PORT}`.bgWhite.black
  );
});

export const instance = new Razorpay({
  key_id: process.env.RAZORPAY_API_KEY || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_API_SECRET || "placeholder",
});
