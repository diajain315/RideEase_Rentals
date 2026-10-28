import express from "express";
import {
  forgotPasswordController,
  loginController,
  googleLoginController,
  registerController,
  userProfileController,
  verifyOtpController,
  resetPasswordController,
  editUserController,
  patchProfileContactController,
  sendOtpController,
} from "../controllers/authController.js";
import { isAdmin, requireSignIn } from "../middlewares/authMiddleware.js";
import formidable from "express-formidable";

const conditionalFormidable = (req, res, next) => {
  const contentType = (req.headers["content-type"] || "").toLowerCase();
  if (contentType.includes("multipart/form-data")) {
    return formidable()(req, res, next);
  }
  next();
};

const router = express.Router();

router.post("/register", conditionalFormidable, registerController);
router.post("/login", loginController);
router.post("/google-login", googleLoginController);
router.get("/google-client-id", (req, res) =>
  res.status(200).send({ clientId: process.env.GOOGLE_CLIENT_ID || "" })
);
router.get("/me", requireSignIn, userProfileController);
router.post("/forgot-password", forgotPasswordController);
router.post("/send-otp", sendOtpController);
router.post("/verify-otp", verifyOtpController);
router.post("/reset-Password", resetPasswordController);
router.put("/edit-user", requireSignIn, editUserController);
router.patch("/contact", requireSignIn, patchProfileContactController);
router.get("/admin-auth", requireSignIn, isAdmin, (req, res) => {
  res.status(200).send({ ok: true });
});

export default router;
