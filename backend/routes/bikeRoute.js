import express from "express";
import { isAdmin, requireSignIn } from "../middlewares/authMiddleware.js";
import {
  addBikeController,
  getBikeAllController,
  getSingleBikeController,
  bikePhotoController,
  deleteBikeController,
  updateBikeController,
  getSingleBikeControllerById,
} from "../controllers/bikeController.js";
import formidable from "express-formidable";

const router = express.Router();

router.post("/add-bike", requireSignIn, isAdmin, formidable(), addBikeController);
router.get("/all", getBikeAllController);
router.get("/single-bike/:slug", getSingleBikeController);
router.get("/single-bike/read/:bid", getSingleBikeControllerById);
router.put("/update-bike/:bid", requireSignIn, isAdmin, formidable(), updateBikeController);
router.delete("/delete-bike/:bid", requireSignIn, isAdmin, deleteBikeController);
router.get("/bike-photo/:bid", bikePhotoController);

export default router;
