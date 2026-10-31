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
  updateLicenseDetails,
  verifyLicenseDocumentController,
  sendOtpController,
} from "../controllers/authController.js";
import { isAdmin, requireSignIn } from "../middlewares/authMiddleware.js";
import formidable from "express-formidable";
import userModel from "../models/userModel.js";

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
router.post("/update-license", requireSignIn, conditionalFormidable, updateLicenseDetails);
router.get("/user-license/:userId", requireSignIn, async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.userId.toString() && req.user.role !== 1) {
      return res.status(403).send({ message: "Unauthorized access to document" });
    }
    const user = await userModel.findById(req.params.userId).select("licenseFile");
    if (!user || !user.licenseFile || !user.licenseFile.data) {
      return res.status(404).send({ message: "No license document found" });
    }
    res.set("Content-Type", user.licenseFile.contentType || "application/pdf");
    res.set("Content-Disposition", "inline");
    return res.status(200).send(user.licenseFile.data);
  } catch (error) {
    res.status(500).send({ message: "Error fetching license", error: error.message });
  }
});
router.post("/verify-license-doc", requireSignIn, formidable(), verifyLicenseDocumentController);
router.post("/verify-otp", verifyOtpController);
router.post("/reset-Password", resetPasswordController);
router.put("/edit-user", requireSignIn, editUserController);
router.patch("/contact", requireSignIn, patchProfileContactController);
router.get("/admin-auth", requireSignIn, isAdmin, (req, res) => {
  res.status(200).send({ ok: true });
});

export default router;
