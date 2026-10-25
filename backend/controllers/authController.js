import { comparePassword, hashPassword } from "../helpers/authHelper.js";
import userModel from "../models/userModel.js";
import orderModel, { COMPLETED_OR_ACTIVE_RENTAL_STATUSES } from "../models/orderModel.js";
import JWT from "jsonwebtoken";
import nodemailer from "nodemailer";
import fs from "fs";
import { verifyDrivingLicenseDocument } from "../helpers/licenseVerificationHelper.js";
import { OAuth2Client } from "google-auth-library";


export const registerController = async (req, res) => {
  try {
    const fields = req.fields || req.body || {};
    let { name, email, password, phone, gender } = fields;

    if (!name || !email || !password || !phone || !gender) {
      return res.status(400).send({ success: false, message: "All fields are required" });
    }

    email = email.trim().toLowerCase();
    let isAdmin = email === "bikerent29@gmail.com";

    const existingUser = await userModel.findOne({ email });
    if (existingUser && !isAdmin) {
      return res.status(409).send({ success: false, message: "Email already exists!" });
    }

    const hashedPassword = await hashPassword(password);
    const user = await new userModel({
      name,
      email,
      password: hashedPassword,
      role: isAdmin ? 1 : 0,
      phone,
      gender,
    }).save();

    res.status(201).send({
      success: true,
      message: "User registered successfully",
      user: {
        name: user.name,
        email: user.email,
        _id: user._id,
        phone: user.phone,
        gender: user.gender,
        hasLicense: Boolean(user.role === 1),
      },
    });
  } catch (error) {
    res.status(500).send({ success: false, message: "Registration error", error: error.message });
  }
};

// ✅ LOGIN Controller
export const loginController = async (req, res) => {
  try {
    let { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).send({ success: false, message: "Missing credentials" });
    }

    email = email.trim().toLowerCase();

    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(401).send({ success: false, message: "Invalid credentials" });
    }
    if (!user.password) {
      return res.status(400).send({
        success: false,
        message: "This account uses Google Sign-In. Please click 'Continue with Google' to log in.",
      });
    }
    if (!(await comparePassword(password, user.password))) {
      return res.status(401).send({ success: false, message: "Invalid credentials" });
    }

    const token = JWT.sign(
      { _id: user._id, name: user.name, role: user.role, serverInstanceId: SERVER_INSTANCE_ID },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    const hasLicense = Boolean((user.licenseFile && user.licenseFile.data) || user.licenseNumber);

    res.status(200).send({
      success: true,
      message: "Login successful",
      user: {
        name: user.name,
        email: user.email,
        _id: user._id,
        role: user.role,
        gender: user.gender,
        phone: user.phone,
        avatar: user.avatar,
        licenseNumber: user.licenseNumber,
        hasLicense,
        authProvider: user.authProvider,
      },
      token,
      serverInstanceId: SERVER_INSTANCE_ID,
    });
  } catch (error) {
    res.status(500).send({ success: false, message: "Login failed", error: error.message });
  }
};

// ✅ GOOGLE LOGIN / SIGNUP Controller

export const userProfileController = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).send({ success: false, message: "User not found" });
    }

    const hasLicense = Boolean((user.licenseFile && user.licenseFile.data) || user.licenseNumber);

    res.status(200).send({
      success: true,
      user: {
        name: user.name,
        email: user.email,
        _id: user._id,
        gender: user.gender,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        licenseNumber: user.licenseNumber,
        hasLicense,
        authProvider: user.authProvider
      },
      message: "User info fetched successfully",
    });
  } catch (error) {
    res.status(500).send({ success: false, error: error.message, message: "Something went wrong" });
  }
};

export const editUserController = async (req, res) => {
  try {
    const { id, formdata } = req.body;
    
    if (!id) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID is required" 
      });
    }

    if (req.user._id.toString() !== id.toString() && req.user.role !== 1) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to edit this user profile"
      });
    }
    
    if (!formdata || Object.keys(formdata).length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: "No data provided for update" 
      });
    }

    const safeUpdate = { ...formdata };
    if (req.user.role !== 1) {
      delete safeUpdate.role;
      delete safeUpdate.password;
    }
    
    const updatedUser = await userModel.findByIdAndUpdate(
      id,
      { $set: safeUpdate },
      { new: true, runValidators: true }
    ).select("-password");
    
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    
    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: updatedUser
    });
    
  } catch (error) {
    console.error("Error updating user:", error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID format"
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
    return res.status(500).json({
      success: false,
      message: "Error updating user profile"
    });
  }
};

// ✅ GET User by ID (Admin or Self)

export const patchProfileContactController = async (req, res) => {
  try {
    const { phone, gender } = req.body || {};
    const updates = {};

    if (phone !== undefined) {
      const cleanedPhone = String(phone).trim();
      if (!/^\d{10}$/.test(cleanedPhone)) {
        return res.status(400).json({
          success: false,
          message: "Phone number must be a valid 10-digit number",
        });
      }
      updates.phone = cleanedPhone;
    }

    if (gender !== undefined) {
      const normalizedGender = String(gender).trim().toLowerCase();
      if (!["male", "female", "other"].includes(normalizedGender)) {
        return res.status(400).json({
          success: false,
          message: "Gender must be 'male', 'female', or 'other'",
        });
      }
      updates.gender = normalizedGender;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update (phone or gender)",
      });
    }

    const updatedUser = await userModel
      .findByIdAndUpdate(req.user._id, { $set: updates }, { new: true })
      .select("-password -licenseFile");

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.status(200).json({
      success: true,
      message: "Contact details partially updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update contact details",
      error: error.message,
    });
  }
};

