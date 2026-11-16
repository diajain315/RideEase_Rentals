import express from "express";
import { requireSignIn } from "../middlewares/authMiddleware.js";
import {
  getOrdersController,
  makeOrderController,
  razorpaySuccessController,
  getBikeBookedSlotsController,
  cancelHoldController,
} from "../controllers/orderController.js";
import BikeOrder from "../models/orderModel.js";
import userModel from "../models/userModel.js";

const router = express.Router();

router.get("/bike-booked-slots/:bikeId", getBikeBookedSlotsController);
router.delete("/cancel-hold/:orderId", requireSignIn, cancelHoldController);
router.post("/make-order", requireSignIn, makeOrderController);
router.get("/orders", requireSignIn, getOrdersController);
router.post("/razorpay-success", requireSignIn, razorpaySuccessController);

router.put("/update-status/:orderId", requireSignIn, async (req, res) => {
  const { status, paymentId } = req.body;
  try {
    const user = await userModel.findById(req.user._id);
    const hasLicense = Boolean(user && (user.licenseNumber || (user.licenseFile && user.licenseFile.data)));
    if (!hasLicense) {
      return res.status(403).json({
        message: "Cannot confirm booking without a verified Driving License on record.",
      });
    }
    const updatedOrder = await BikeOrder.findByIdAndUpdate(
      req.params.orderId,
      { status, paymentId },
      { new: true }
    );
    if (!updatedOrder) {
      return res.status(404).json({ message: "Order not found" });
    }
    res.status(200).json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: "Error updating order", error: error.message });
  }
});

export default router;
